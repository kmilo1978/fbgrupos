import fs from 'node:fs';
import path from 'node:path';
import initSqlJs, { type Database } from 'sql.js';
import type {
  Account,
  ActivityLog,
  AdLibraryFavorite,
  AiConfig,
  AppSettings,
  Campaign,
  Destination,
  DestinationKind,
  JoinTemplate,
  OpportunityIntent,
  OpportunityItem,
  OpportunityStatus,
  OpportunityTargetKind,
  ScheduledJob,
  ViralConfig,
} from '../src/core/types';

export interface AppDataSnapshot {
  accounts: Account[];
  destinations: Destination[];
  campaigns: Campaign[];
  scheduledJobs: ScheduledJob[];
  viralConfig: ViralConfig;
  activityLogs: ActivityLog[];
  aiConfig: AiConfig;
  settings: AppSettings;
  joinTemplates: JoinTemplate[];
  opportunities: OpportunityItem[];
  opportunityKeywords: string[];
  adLibraryFavorites: AdLibraryFavorite[];
  activeAccountId: string;
}

const DEFAULT_AI: AiConfig = {
  provider: 'OpenAI',
  endpoint: 'https://api.openai.com/v1/chat/completions',
  apiKey: '',
  model: 'gpt-4o-mini',
};

const DEFAULT_SETTINGS: AppSettings = {
  showAssistedWindow: true,
  celebrateOnComplete: true,
  sounds: true,
  theme: 'dark',
};

const DEFAULT_VIRAL: ViralConfig = {
  id: 'default',
  active: false,
  images: [],
  caption: '',
  commentText: '',
  pageIds: [],
  intervalMinutes: 30,
  currentImageIndex: 0,
  nextRunAt: null,
};

export class SqliteStore {
  private db!: Database;
  private filePath: string | null;

  private constructor(db: Database, filePath: string | null) {
    this.db = db;
    this.filePath = filePath;
  }

  static async create(filePath: string | null, wasmPath?: string): Promise<SqliteStore> {
    const SQL = await initSqlJs(
      wasmPath ? { locateFile: () => wasmPath } : undefined,
    );
    let db: Database;
    if (filePath && fs.existsSync(filePath)) {
      const buf = fs.readFileSync(filePath);
      db = new SQL.Database(buf);
    } else {
      db = new SQL.Database();
    }
    const store = new SqliteStore(db, filePath);
    store.migrate();
    return store;
  }

  private persist(): void {
    if (!this.filePath) return;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const data = this.db.export();
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, Buffer.from(data));
    fs.renameSync(tmp, this.filePath);
  }

  private migrate(): void {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        auth_mode TEXT NOT NULL DEFAULT 'assisted',
        status TEXT NOT NULL DEFAULT 'disconnected',
        page_access_token TEXT DEFAULT '',
        meta_plan TEXT DEFAULT 'free',
        monthly_link_limit INTEGER DEFAULT 2,
        maturity TEXT DEFAULT 'growing',
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS destinations (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        name TEXT NOT NULL,
        url TEXT NOT NULL,
        niche TEXT DEFAULT '',
        external_id TEXT DEFAULT '',
        member_count INTEGER,
        posts_per_day INTEGER,
        selected INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS campaigns (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        text TEXT NOT NULL,
        link TEXT DEFAULT '',
        comment_text TEXT DEFAULT '',
        media_json TEXT NOT NULL DEFAULT '[]',
        destination_kind TEXT NOT NULL DEFAULT 'group',
        destination_ids_json TEXT NOT NULL DEFAULT '[]',
        account_ids_json TEXT NOT NULL DEFAULT '[]',
        delay_seconds INTEGER NOT NULL DEFAULT 60,
        parallel_accounts INTEGER NOT NULL DEFAULT 0,
        use_ai INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS scheduled_jobs (
        id TEXT PRIMARY KEY,
        campaign_id TEXT,
        title TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        run_at INTEGER NOT NULL,
        repeat_daily INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS viral_configs (
        id TEXT PRIMARY KEY,
        active INTEGER NOT NULL DEFAULT 0,
        images_json TEXT NOT NULL DEFAULT '[]',
        caption TEXT DEFAULT '',
        comment_text TEXT DEFAULT '',
        page_ids_json TEXT NOT NULL DEFAULT '[]',
        interval_minutes INTEGER NOT NULL DEFAULT 30,
        current_image_index INTEGER NOT NULL DEFAULT 0,
        next_run_at INTEGER
      );
      CREATE TABLE IF NOT EXISTS activity_logs (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        status TEXT NOT NULL,
        destination_name TEXT,
        account_name TEXT,
        has_external_link INTEGER DEFAULT 0,
        message TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS opportunities (
        id TEXT PRIMARY KEY,
        target_kind TEXT NOT NULL,
        search_query TEXT DEFAULT '',
        post_url TEXT DEFAULT '',
        post_text TEXT NOT NULL,
        comments_text TEXT DEFAULT '',
        comment_count INTEGER NOT NULL DEFAULT 0,
        intent TEXT NOT NULL DEFAULT 'media',
        intent_reason TEXT DEFAULT '',
        suggested_reply TEXT DEFAULT '',
        include_link INTEGER NOT NULL DEFAULT 0,
        utm_url TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        created_at INTEGER NOT NULL
      );
    `);

    try {
      this.db.run("ALTER TABLE destinations ADD COLUMN niche TEXT DEFAULT ''");
    } catch {
      // Column already exists
    }
    try {
      this.db.run("ALTER TABLE accounts ADD COLUMN meta_plan TEXT DEFAULT 'free'");
    } catch {
      // exists
    }
    try {
      this.db.run('ALTER TABLE accounts ADD COLUMN monthly_link_limit INTEGER DEFAULT 2');
    } catch {
      // exists
    }
    try {
      this.db.run("ALTER TABLE accounts ADD COLUMN maturity TEXT DEFAULT 'growing'");
    } catch {
      // exists
    }
    try {
      this.db.run('ALTER TABLE activity_logs ADD COLUMN has_external_link INTEGER DEFAULT 0');
    } catch {
      // exists
    }

    const countRes = this.db.exec('SELECT COUNT(*) FROM accounts');
    const count = Number(countRes[0]?.values[0]?.[0] ?? 0);
    if (count === 0) {
      this.db.run(
        `INSERT INTO accounts (id, name, auth_mode, status, page_access_token, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        ['default', 'Cuenta principal', 'assisted', 'disconnected', '', Date.now()],
      );
      this.setSetting('activeAccountId', 'default');
      this.setSetting('aiConfig', DEFAULT_AI);
      this.setSetting('appSettings', DEFAULT_SETTINGS);
      this.saveViralConfig(DEFAULT_VIRAL);
    }
    this.persist();
  }

  private queryAll<T>(sql: string, params: (string | number | null)[] = []): T[] {
    const stmt = this.db.prepare(sql);
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as T);
    }
    stmt.free();
    return rows;
  }

  getSetting<T>(key: string, fallback: T): T {
    const rows = this.queryAll<{ value_json: string }>(
      'SELECT value_json FROM settings WHERE key = ?',
      [key],
    );
    if (!rows.length) return fallback;
    try {
      return JSON.parse(rows[0].value_json) as T;
    } catch {
      return fallback;
    }
  }

  setSetting(key: string, value: unknown): void {
    this.db.run(
      `INSERT INTO settings (key, value_json) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json`,
      [key, JSON.stringify(value)],
    );
    this.persist();
  }

  listAccounts(): Account[] {
    return this.queryAll<Record<string, unknown>>('SELECT * FROM accounts ORDER BY created_at ASC').map(
      (r) => ({
        id: String(r.id),
        name: String(r.name),
        authMode: (r.auth_mode as Account['authMode']) || 'assisted',
        status: (r.status as Account['status']) || 'disconnected',
        pageAccessToken: String(r.page_access_token ?? ''),
        metaPlan: (r.meta_plan as Account['metaPlan']) || 'free',
        monthlyLinkLimit: r.monthly_link_limit != null ? Number(r.monthly_link_limit) : 2,
        maturity: (r.maturity as Account['maturity']) || 'growing',
        createdAt: Number(r.created_at),
      }),
    );
  }

  upsertAccount(acc: Account): void {
    this.db.run(
      `INSERT INTO accounts (id, name, auth_mode, status, page_access_token, meta_plan, monthly_link_limit, maturity, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         auth_mode = excluded.auth_mode,
         status = excluded.status,
         page_access_token = excluded.page_access_token,
         meta_plan = excluded.meta_plan,
         monthly_link_limit = excluded.monthly_link_limit,
         maturity = excluded.maturity`,
      [
        acc.id,
        acc.name,
        acc.authMode,
        acc.status,
        acc.pageAccessToken ?? '',
        acc.metaPlan ?? 'free',
        acc.monthlyLinkLimit ?? 2,
        acc.maturity ?? 'growing',
        acc.createdAt,
      ],
    );
    this.persist();
  }

  deleteAccount(id: string): void {
    this.db.run('DELETE FROM destinations WHERE account_id = ?', [id]);
    this.db.run('DELETE FROM accounts WHERE id = ?', [id]);
    this.persist();
  }

  listDestinations(accountId?: string, kind?: DestinationKind): Destination[] {
    const clauses: string[] = [];
    const params: (string | number)[] = [];
    if (accountId) {
      clauses.push('account_id = ?');
      params.push(accountId);
    }
    if (kind) {
      clauses.push('kind = ?');
      params.push(kind);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    return this.queryAll<Record<string, unknown>>(
      `SELECT * FROM destinations ${where} ORDER BY created_at DESC`,
      params,
    ).map((r) => ({
      id: String(r.id),
      accountId: String(r.account_id),
      kind: r.kind as DestinationKind,
      name: String(r.name),
      url: String(r.url),
      niche: r.niche ? String(r.niche) : '',
      externalId: r.external_id ? String(r.external_id) : undefined,
      memberCount: r.member_count != null ? Number(r.member_count) : null,
      postsPerDay: r.posts_per_day != null ? Number(r.posts_per_day) : null,
      selected: Number(r.selected) === 1,
      createdAt: Number(r.created_at),
    }));
  }

  upsertDestination(dest: Destination): void {
    this.db.run(
      `INSERT INTO destinations (id, account_id, kind, name, url, niche, external_id, member_count, posts_per_day, selected, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         url = excluded.url,
         niche = excluded.niche,
         external_id = excluded.external_id,
         member_count = excluded.member_count,
         posts_per_day = excluded.posts_per_day,
         selected = excluded.selected`,
      [
        dest.id,
        dest.accountId,
        dest.kind,
        dest.name,
        dest.url,
        dest.niche ?? '',
        dest.externalId ?? '',
        dest.memberCount ?? null,
        dest.postsPerDay ?? null,
        dest.selected ? 1 : 0,
        dest.createdAt,
      ],
    );
    this.persist();
  }

  toggleDestination(id: string, selected: boolean): void {
    this.db.run('UPDATE destinations SET selected = ? WHERE id = ?', [selected ? 1 : 0, id]);
    this.persist();
  }

  deleteDestination(id: string): void {
    this.db.run('DELETE FROM destinations WHERE id = ?', [id]);
    this.persist();
  }

  clearDestinations(accountId: string, kind: DestinationKind): void {
    this.db.run('DELETE FROM destinations WHERE account_id = ? AND kind = ?', [accountId, kind]);
    this.persist();
  }

  listCampaigns(): Campaign[] {
    return this.queryAll<Record<string, unknown>>('SELECT * FROM campaigns ORDER BY updated_at DESC').map(
      (r) => ({
        id: String(r.id),
        name: String(r.name),
        text: String(r.text),
        link: String(r.link ?? ''),
        commentText: String(r.comment_text ?? ''),
        media: JSON.parse(String(r.media_json || '[]')),
        destinationKind: (r.destination_kind as DestinationKind) || 'group',
        destinationIds: JSON.parse(String(r.destination_ids_json || '[]')),
        accountIds: JSON.parse(String(r.account_ids_json || '[]')),
        delaySeconds: Number(r.delay_seconds ?? 60),
        parallelAccounts: Number(r.parallel_accounts) === 1,
        useAi: Number(r.use_ai) === 1,
        createdAt: Number(r.created_at),
        updatedAt: Number(r.updated_at),
      }),
    );
  }

  upsertCampaign(c: Campaign): void {
    this.db.run(
      `INSERT INTO campaigns (id, name, text, link, comment_text, media_json, destination_kind, destination_ids_json, account_ids_json, delay_seconds, parallel_accounts, use_ai, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         text = excluded.text,
         link = excluded.link,
         comment_text = excluded.comment_text,
         media_json = excluded.media_json,
         destination_kind = excluded.destination_kind,
         destination_ids_json = excluded.destination_ids_json,
         account_ids_json = excluded.account_ids_json,
         delay_seconds = excluded.delay_seconds,
         parallel_accounts = excluded.parallel_accounts,
         use_ai = excluded.use_ai,
         updated_at = excluded.updated_at`,
      [
        c.id,
        c.name,
        c.text,
        c.link,
        c.commentText,
        JSON.stringify(c.media),
        c.destinationKind,
        JSON.stringify(c.destinationIds),
        JSON.stringify(c.accountIds),
        c.delaySeconds,
        c.parallelAccounts ? 1 : 0,
        c.useAi ? 1 : 0,
        c.createdAt,
        c.updatedAt,
      ],
    );
    this.persist();
  }

  deleteCampaign(id: string): void {
    this.db.run('DELETE FROM campaigns WHERE id = ?', [id]);
    this.persist();
  }

  listScheduledJobs(): ScheduledJob[] {
    return this.queryAll<Record<string, unknown>>(
      'SELECT * FROM scheduled_jobs ORDER BY run_at ASC',
    ).map((r) => ({
      id: String(r.id),
      campaignId: r.campaign_id ? String(r.campaign_id) : null,
      title: String(r.title),
      payload: JSON.parse(String(r.payload_json)),
      runAt: Number(r.run_at),
      repeatDaily: Number(r.repeat_daily) === 1,
      status: r.status as ScheduledJob['status'],
      createdAt: Number(r.created_at),
    }));
  }

  upsertScheduledJob(job: ScheduledJob): void {
    this.db.run(
      `INSERT INTO scheduled_jobs (id, campaign_id, title, payload_json, run_at, repeat_daily, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         title = excluded.title,
         payload_json = excluded.payload_json,
         run_at = excluded.run_at,
         repeat_daily = excluded.repeat_daily,
         status = excluded.status`,
      [
        job.id,
        job.campaignId ?? null,
        job.title,
        JSON.stringify(job.payload),
        job.runAt,
        job.repeatDaily ? 1 : 0,
        job.status,
        job.createdAt,
      ],
    );
    this.persist();
  }

  deleteScheduledJob(id: string): void {
    this.db.run('DELETE FROM scheduled_jobs WHERE id = ?', [id]);
    this.persist();
  }

  getViralConfig(): ViralConfig {
    const rows = this.queryAll<Record<string, unknown>>(
      'SELECT * FROM viral_configs WHERE id = ?',
      ['default'],
    );
    if (!rows.length) return DEFAULT_VIRAL;
    const r = rows[0];
    return {
      id: String(r.id),
      active: Number(r.active) === 1,
      images: JSON.parse(String(r.images_json || '[]')),
      caption: String(r.caption ?? ''),
      commentText: String(r.comment_text ?? ''),
      pageIds: JSON.parse(String(r.page_ids_json || '[]')),
      intervalMinutes: Number(r.interval_minutes ?? 30),
      currentImageIndex: Number(r.current_image_index ?? 0),
      nextRunAt: r.next_run_at != null ? Number(r.next_run_at) : null,
    };
  }

  saveViralConfig(v: ViralConfig): void {
    this.db.run(
      `INSERT INTO viral_configs (id, active, images_json, caption, comment_text, page_ids_json, interval_minutes, current_image_index, next_run_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         active = excluded.active,
         images_json = excluded.images_json,
         caption = excluded.caption,
         comment_text = excluded.comment_text,
         page_ids_json = excluded.page_ids_json,
         interval_minutes = excluded.interval_minutes,
         current_image_index = excluded.current_image_index,
         next_run_at = excluded.next_run_at`,
      [
        v.id || 'default',
        v.active ? 1 : 0,
        JSON.stringify(v.images),
        v.caption,
        v.commentText,
        JSON.stringify(v.pageIds),
        Math.max(1, v.intervalMinutes),
        v.currentImageIndex,
        v.nextRunAt,
      ],
    );
    this.persist();
  }

  listActivityLogs(limit = 500): ActivityLog[] {
    return this.queryAll<Record<string, unknown>>(
      'SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT ?',
      [limit],
    ).map((r) => ({
      id: String(r.id),
      kind: r.kind as ActivityLog['kind'],
      status: r.status as ActivityLog['status'],
      destinationName: r.destination_name ? String(r.destination_name) : undefined,
      accountName: r.account_name ? String(r.account_name) : undefined,
      hasExternalLink: Number(r.has_external_link ?? 0) === 1,
      message: String(r.message),
      createdAt: Number(r.created_at),
    }));
  }

  appendActivityLog(log: ActivityLog): void {
    this.db.run(
      `INSERT INTO activity_logs (id, kind, status, destination_name, account_name, has_external_link, message, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        log.id,
        log.kind,
        log.status,
        log.destinationName ?? null,
        log.accountName ?? null,
        log.hasExternalLink ? 1 : 0,
        log.message,
        log.createdAt,
      ],
    );
    this.persist();
  }

  clearActivityLogs(): void {
    this.db.run('DELETE FROM activity_logs');
    this.persist();
  }

  listOpportunities(): OpportunityItem[] {
    return this.queryAll<Record<string, unknown>>(
      'SELECT * FROM opportunities ORDER BY created_at DESC',
    ).map((r) => ({
      id: String(r.id),
      targetKind: r.target_kind as OpportunityTargetKind,
      searchQuery: String(r.search_query ?? ''),
      postUrl: String(r.post_url ?? ''),
      postText: String(r.post_text),
      commentsText: String(r.comments_text ?? ''),
      commentCount: Number(r.comment_count ?? 0),
      intent: r.intent as OpportunityIntent,
      intentReason: String(r.intent_reason ?? ''),
      suggestedReply: String(r.suggested_reply ?? ''),
      includeLink: Number(r.include_link) === 1,
      utmUrl: String(r.utm_url ?? ''),
      status: r.status as OpportunityStatus,
      createdAt: Number(r.created_at),
    }));
  }

  upsertOpportunity(item: OpportunityItem): void {
    this.db.run(
      `INSERT INTO opportunities (id, target_kind, search_query, post_url, post_text, comments_text, comment_count, intent, intent_reason, suggested_reply, include_link, utm_url, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         suggested_reply = excluded.suggested_reply,
         status = excluded.status,
         include_link = excluded.include_link,
         utm_url = excluded.utm_url`,
      [
        item.id,
        item.targetKind,
        item.searchQuery,
        item.postUrl,
        item.postText,
        item.commentsText,
        item.commentCount,
        item.intent,
        item.intentReason,
        item.suggestedReply,
        item.includeLink ? 1 : 0,
        item.utmUrl,
        item.status,
        item.createdAt,
      ],
    );
    this.persist();
  }

  deleteOpportunity(id: string): void {
    this.db.run('DELETE FROM opportunities WHERE id = ?', [id]);
    this.persist();
  }

  getSnapshot(): AppDataSnapshot {
    return {
      accounts: this.listAccounts(),
      destinations: this.listDestinations(),
      campaigns: this.listCampaigns(),
      scheduledJobs: this.listScheduledJobs(),
      viralConfig: this.getViralConfig(),
      activityLogs: this.listActivityLogs(),
      aiConfig: this.getSetting('aiConfig', DEFAULT_AI),
      settings: this.getSetting('appSettings', DEFAULT_SETTINGS),
      joinTemplates: this.getSetting<JoinTemplate[]>('joinTemplates', []),
      opportunities: this.listOpportunities(),
      opportunityKeywords: this.getSetting<string[]>('opportunityKeywords', []),
      adLibraryFavorites: this.getSetting<AdLibraryFavorite[]>('adLibraryFavorites', []),
      activeAccountId: this.getSetting('activeAccountId', 'default'),
    };
  }
}
