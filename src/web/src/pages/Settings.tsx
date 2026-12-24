import { AccountRegistrationStatus } from "../registration/AccountRegistrationStatus";
import { RegistrationAdmin } from "../registration/RegistrationAdmin";
import { KeyRound, Pencil, Plus, Trash2, UserPlus, Users } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "../api";
import { PageBody } from "../components/Layout";
import { Badge, Dialog, Empty, ErrorBanner, Loading, Notice, PageHeader, Spinner, useConfirm, useToast } from "../components/ui";
import { useApp, useUser } from "../context";
import { ROLE_LABEL, dateTime } from "../lib/format";
import { errorText, useAsync } from "../lib/hooks";
import { DISPLAY_NAME_MAX, USERNAME_HINT, USERNAME_MAX, usernameOk } from "../lib/accountRules";
import { PASSWORD_HINT, passwordLengthOk } from "../lib/passwordRules";
import type { Account, Group, Role } from "../types";

function Section({ title, hint, actions, children }: { title: string; hint?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 px-4 py-3 sm:px-5 dark:border-zinc-800">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {hint && <p className="text-xs text-muted">{hint}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

function Profile() {
  const user = useUser();
  const { setUser } = useApp();
  const toast = useToast();
  const [name, setName] = useState(user.display_name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      setUser(await api.updateMe(name.trim()));
      toast("顯示名稱改好了");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="個人資料" hint={`帳號 ${user.username}・${ROLE_LABEL[user.role]}`}>
      <form
        className="flex max-w-lg flex-col gap-3 p-4 sm:p-5"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div>
          <label className="label" htmlFor="me-name">
            顯示名稱
          </label>
          <input id="me-name" className="input" value={name} maxLength={DISPLAY_NAME_MAX} onChange={(e) => setName(e.target.value)} />
          <p className="hint">其他人在關鍵字和留言上看到的名字。</p>
        </div>
        {error && <ErrorBanner message={error} />}
        <button className="btn btn-secondary self-start" disabled={busy || !name.trim() || name.trim() === user.display_name}>
          {busy && <Spinner />} 儲存
        </button>
      </form>
    </Section>
  );
}

function Password() {
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mismatch = again !== "" && next !== again;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.changePassword(current, next);
      setCurrent("");
      setNext("");
      setAgain("");
      toast("密碼改好了，其他裝置要重新登入");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="密碼">
      <form
        className="flex max-w-lg flex-col gap-3 p-4 sm:p-5"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div>
          <label className="label" htmlFor="pw-current">
            目前的密碼
          </label>
          <input
            id="pw-current"
            className="input"
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="pw-new">
            新密碼
          </label>
          <input
            id="pw-new"
            className="input"
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
          <p className="hint">{PASSWORD_HINT}</p>
        </div>
        <div>
          <label className="label" htmlFor="pw-again">
            再打一次新密碼
          </label>
          <input
            id="pw-again"
            className="input"
            type="password"
            autoComplete="new-password"
            value={again}
            onChange={(e) => setAgain(e.target.value)}
          />
          {mismatch && <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">兩次打的不一樣</p>}
        </div>
        {error && <ErrorBanner message={error} />}
        <button className="btn btn-secondary self-start" disabled={busy || !current || !passwordLengthOk(next) || next !== again}>
          {busy ? <Spinner /> : <KeyRound className="size-4" />} 改密碼
        </button>
      </form>
    </Section>
  );
}

/** 新增帳號，或（`account` 有值時）改名字、重設密碼。 */
function AccountDialog({
  open,
  account,
  onClose,
  onSaved,
}: {
  open: boolean;
  account?: Account;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("member");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setUsername(account?.username ?? "");
    setDisplayName(account?.display_name ?? "");
    setPassword("");
    setRole(account?.role ?? "member");
    setError(null);
  }, [open, account]);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      if (account) {
        await api.updateUser(account.id, {
          display_name: displayName.trim() || undefined,
          password: password || undefined,
        });
        toast(password ? "已儲存，密碼也重設了" : "已儲存");
      } else {
        await api.createUser({ username: username.trim(), display_name: displayName.trim(), password, role });
        toast(`建立了帳號 ${username.trim()}`);
      }
      onSaved();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const ready = account ? password === "" || passwordLengthOk(password) : usernameOk(username.trim()) && passwordLengthOk(password);
  const dirty = account
    ? displayName !== account.display_name || password !== ""
    : Boolean(username || displayName || password);

  return (
    <Dialog
      open={open}
      title={account ? `編輯帳號 ${account.username}` : "新增帳號"}
      onClose={onClose}
      dirty={dirty}
      footer={
        <button className="btn btn-primary" disabled={busy || !ready} onClick={() => void save()}>
          {busy && <Spinner />} {account ? "儲存" : "建立"}
        </button>
      }
    >
      <div className="flex flex-col gap-3">
        {!account && (
          <div>
            <label className="label" htmlFor="acct-username">
              帳號
            </label>
            <input
              id="acct-username"
              className="input"
              autoComplete="off"
              maxLength={USERNAME_MAX}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <p className="hint">{USERNAME_HINT}。建立之後不能改。</p>
          </div>
        )}
        <div>
          <label className="label" htmlFor="acct-name">
            顯示名稱
          </label>
          <input
            id="acct-name"
            className="input"
            maxLength={DISPLAY_NAME_MAX}
            placeholder={account ? "" : "不填就用帳號"}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="acct-password">
            {account ? "重設密碼" : "密碼"}
          </label>
          <input
            id="acct-password"
            className="input"
            type="password"
            autoComplete="new-password"
            placeholder={account ? "不改就留白" : ""}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <p className="hint">{PASSWORD_HINT}請用別的管道把密碼交給對方，並請對方登入後自己改掉。</p>
        </div>
        {!account && (
          <div>
            <label className="label" htmlFor="acct-role">
              角色
            </label>
            <select id="acct-role" className="input" value={role} onChange={(e) => setRole(e.target.value as Role)}>
              <option value="member">成員</option>
              <option value="admin">管理員（可以管理帳號和群組）</option>
            </select>
          </div>
        )}
        {error && <ErrorBanner message={error} />}
      </div>
    </Dialog>
  );
}

function Accounts({ accounts, error, reload }: { accounts?: Account[]; error: string | null; reload: () => Promise<void> }) {
  const me = useUser();
  const toast = useToast();
  const [dialog, setDialog] = useState<{ account?: Account } | null>(null);
  const [confirmation, ask] = useConfirm();

  const change = async (account: Account, input: { role?: Role; disabled?: boolean }) => {
    await api.updateUser(account.id, input);
    await reload();
  };
  const changeRole = (account: Account, role: Role) =>
    ask({
      title: role === "admin" ? "設為管理員" : "取消管理員",
      body: (
        <p>
          {role === "admin" ? "要把" : "要取消"}「<strong>{account.display_name}</strong>」（{account.username}）
          {role === "admin" ? "設為管理員嗎？對方可以管理所有帳號、群組和註冊申請。" : "的管理員身分嗎？對方會變成一般成員，不能再管理帳號和群組。"}
        </p>
      ),
      confirm: role === "admin" ? "設為管理員" : "取消管理員",
      run: () => change(account, { role }),
    });
  const disable = (account: Account) =>
    ask({
      title: "停用帳號",
      body: (
        <p>
          要停用「<strong>{account.display_name}</strong>」（{account.username}）嗎？對方會馬上被登出、不能再登入，API
          金鑰也會失效。寫過的關鍵字會留著，之後可以重新啟用。
        </p>
      ),
      confirm: "停用",
      run: () => change(account, { disabled: true }),
    });
  const enable = async (account: Account) => {
    try {
      await change(account, { disabled: false });
      toast(`已重新啟用 ${account.username}`);
    } catch (e) {
      toast(errorText(e), "error");
    }
  };

  return (
    <Section
      title="帳號"
      hint="離開的人停用就好：他們寫的關鍵字會留著。"
      actions={
        <button className="btn btn-secondary" onClick={() => setDialog({})}>
          <UserPlus className="size-4" /> 新增帳號
        </button>
      }
    >
      {error && (
        <div className="p-4">
          <ErrorBanner message={error} />
        </div>
      )}
      {!accounts && !error && <Loading />}
      {accounts && (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-zinc-100 dark:border-zinc-800">
                <th className="th">帳號</th>
                <th className="th">角色</th>
                <th className="th hidden text-right sm:table-cell">關鍵字</th>
                <th className="th hidden sm:table-cell">建立時間</th>
                <th className="th" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {accounts.map((a) => {
                const self = a.id === me.id;
                return (
                  <tr key={a.id} className={a.disabled ? "text-muted" : ""}>
                    <td className="td align-middle">
                      <span className="font-semibold">{a.display_name}</span>
                      <span className="ml-2 font-mono text-xs text-muted">{a.username}</span>
                      {self && <span className="ml-2 text-xs text-muted">（你）</span>}
                      <AccountRegistrationStatus status={a.account_status} />
                      {a.disabled && (
                        <span className="ml-2">
                          <Badge tone="red">已停用</Badge>
                        </span>
                      )}
                    </td>
                    <td className="td align-middle">
                      <select
                        className="input w-auto py-1 text-xs"
                        aria-label={`${a.username} 的角色`}
                        value={a.role}
                        disabled={self || (a.account_status !== undefined && a.account_status !== "active")}
                        onChange={(e) => changeRole(a, e.target.value as Role)}
                      >
                        <option value="member">{ROLE_LABEL.member}</option>
                        <option value="admin">{ROLE_LABEL.admin}</option>
                      </select>
                    </td>
                    <td className="td align-middle hidden text-right tabular-nums sm:table-cell">{a.keyword_count}</td>
                    <td className="td align-middle hidden whitespace-nowrap sm:table-cell">{dateTime(a.created_at)}</td>
                    <td className="td align-middle whitespace-nowrap">
                      <span className="flex justify-end">
                        <button className="btn btn-ghost px-2 py-1 text-xs" onClick={() => setDialog({ account: a })}>
                          <Pencil className="size-4" /> 編輯
                        </button>
                        {!self && (!a.account_status || a.account_status === "active") && (
                          <button
                            className="btn btn-ghost px-2 py-1 text-xs"
                            onClick={() => (a.disabled ? void enable(a) : disable(a))}
                          >
                            {a.disabled ? "重新啟用" : "停用"}
                          </button>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <AccountDialog
        open={dialog !== null}
        account={dialog?.account}
        onClose={() => setDialog(null)}
        onSaved={() => {
          setDialog(null);
          void reload();
        }}
      />
      {confirmation}
    </Section>
  );
}

function GroupDialog({
  open,
  group,
  accounts,
  onClose,
  onSaved,
}: {
  open: boolean;
  group?: Group;
  accounts: Account[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState("");
  const [members, setMembers] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(group?.name ?? "");
    setMembers(new Set(group?.members.map((m) => m.id) ?? []));
    setError(null);
  }, [open, group]);

  const before = group?.members.map((m) => m.id) ?? [];
  const removed = before.filter((id) => !members.has(id));
  const dirty = name !== (group?.name ?? "") || removed.length > 0 || members.size !== before.length;

  const toggle = (id: number) =>
    setMembers((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      if (group) await api.updateGroup(group.id, { name: name.trim(), member_ids: [...members] });
      else await api.createGroup(name.trim(), [...members]);
      onSaved();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      title={group ? "編輯群組" : "新增群組"}
      onClose={onClose}
      dirty={dirty}
      footer={
        <button className="btn btn-primary" disabled={busy || !name.trim()} onClick={() => void save()}>
          {busy && <Spinner />} {group ? "儲存" : "建立"}
        </button>
      }
    >
      <div className="flex flex-col gap-3">
        <div>
          <label className="label" htmlFor="group-name">
            群組名稱
          </label>
          <input id="group-name" className="input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <fieldset>
          <legend className="label">成員（{members.size}）</legend>
          <div className="max-h-56 overflow-y-auto rounded border border-zinc-200 dark:border-zinc-800">
            {accounts
              .filter((a) => ((!a.disabled && (!a.account_status || a.account_status === "active")) || members.has(a.id)))
              .map((a) => (
                <label
                  key={a.id}
                  className="flex cursor-pointer items-center gap-3 border-b border-zinc-100 px-3 py-2 text-sm last:border-b-0 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50"
                >
                  <input
                    type="checkbox"
                    className="size-4 accent-brand-600"
                    checked={members.has(a.id)}
                    onChange={() => toggle(a.id)}
                  />
                  {a.display_name}
                  <span className="font-mono text-xs text-muted">{a.username}</span>
                </label>
              ))}
          </div>
        </fieldset>
        {removed.length > 0 && (
          <Notice tone="warn">
            移出的 {removed.length} 個人不再因為這個群組看得到大家分享的語法；他們用這些語法組出來的關鍵字會停在現在的內容。
          </Notice>
        )}
        {error && <ErrorBanner message={error} />}
      </div>
    </Dialog>
  );
}

function Groups({ accounts }: { accounts?: Account[] }) {
  const admin = useUser().role === "admin";
  const { data, error, reload } = useAsync(() => api.groups(), []);
  const [dialog, setDialog] = useState<{ group?: Group } | null>(null);
  const [confirmation, ask] = useConfirm();

  const remove = (group: Group) =>
    ask({
      title: "刪除群組",
      body: (
        <p>
          要刪除群組「<strong>{group.name}</strong>」（{group.members.length} 人）嗎？關鍵字不會被刪，只是這群人不再因為這個群組看得到彼此分享的語法。群組刪了不能復原，只能重建。
        </p>
      ),
      confirm: "刪除群組",
      run: async () => {
        await api.deleteGroup(group.id);
        await reload();
      },
    });

  return (
    <Section
      title="群組"
      hint={admin ? "分享範圍選「群組」的關鍵字，同一個群組的人看得到。" : "你在這些群組裡；群組由管理員設定。"}
      actions={
        admin && (
          <button className="btn btn-secondary" onClick={() => setDialog({})}>
            <Plus className="size-4" /> 新增群組
          </button>
        )
      }
    >
      {error && (
        <div className="p-4">
          <ErrorBanner message={error} />
        </div>
      )}
      {data && data.length === 0 && (
        <Empty icon={Users} title={admin ? "還沒有群組" : "你還不在任何群組裡"}>
          {admin ? "建一個群組、把人加進去，他們就能互相看到分享給群組的關鍵字。" : "分享範圍選「群組」的關鍵字，要同一個群組的人才看得到。"}
        </Empty>
      )}
      {data && data.length > 0 && (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {data.map((g) => (
            <li key={g.id} className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  {g.name}
                  <span className="ml-2 text-xs font-normal text-muted">{g.members.length} 人</span>
                </p>
                <p className="mt-1 flex flex-wrap gap-2">
                  {g.members.map((m) =>
                    m.active === false ? (
                      <Badge key={m.id} title="帳號停用或還沒核准，現在看不到群組的語法">
                        {m.display_name}（未啟用）
                      </Badge>
                    ) : (
                      <Badge key={m.id}>{m.display_name}</Badge>
                    ),
                  )}
                </p>
              </div>
              {admin && (
                <span className="flex shrink-0">
                  <button className="btn btn-ghost px-2 py-1" title={`編輯 ${g.name}`} onClick={() => setDialog({ group: g })}>
                    <Pencil className="size-4" />
                  </button>
                  <button className="btn btn-ghost px-2 py-1" title={`刪除 ${g.name}`} onClick={() => remove(g)}>
                    <Trash2 className="size-4" />
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <GroupDialog
        open={dialog !== null}
        group={dialog?.group}
        accounts={accounts ?? []}
        onClose={() => setDialog(null)}
        onSaved={() => {
          setDialog(null);
          void reload();
        }}
      />
      {confirmation}
    </Section>
  );
}

export function Settings() {
  const admin = useUser().role === "admin";
  // 只有管理員拿得到帳號清單
  const accounts = useAsync(() => (admin ? api.users() : Promise.resolve(undefined)), [admin]);

  return (
    <PageBody>
      <PageHeader title="設定" subtitle={admin ? "你的帳號，以及團隊的帳號和群組。" : "你的帳號和所在的群組。"} />
      <div className="flex flex-col gap-4">
        <Groups accounts={accounts.data} />
        {admin && <Accounts accounts={accounts.data} error={accounts.error} reload={accounts.reload} />}
        {admin && <RegistrationAdmin onReviewed={() => void accounts.reload()} />}
        <div className="grid items-start gap-4 md:grid-cols-2">
          <Profile />
          <Password />
        </div>
      </div>
    </PageBody>
  );
}
