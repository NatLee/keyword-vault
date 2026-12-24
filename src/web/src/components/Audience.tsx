import { api } from "../api";
import { useOptionalUser } from "../context";
import { groupAudience, type GroupAudience } from "../lib/audience";
import { useAsync } from "../lib/hooks";
import type { Keyword, User } from "../types";
import { Notice } from "./ui";

/** 「行銷企劃（3 人）、產品研究（2 人）」 */
function GroupList({ audience }: { audience: GroupAudience }) {
  return (
    <ul className="audience-groups">
      {audience.groups.map((g) => (
        <li key={g.id}>
          <strong>{g.name}</strong>
          <span>{g.people} 人</span>
        </li>
      ))}
    </ul>
  );
}

function useGroupAudience(ownerId: number | undefined, viewer: User | null) {
  const groups = useAsync(() => api.groups(), []);
  const audience = groups.data && ownerId !== undefined && viewer ? groupAudience(groups.data, ownerId, viewer) : null;
  return { audience, error: groups.error, loading: groups.loading };
}

/**
 * 編輯器裡選了「群組」時：說清楚實際會看到的是哪些群組、幾個人；
 * 不在任何群組裡就提醒，選了等於只有自己看得到。
 */
export function EditorAudience({ ownerId }: { ownerId?: number }) {
  const viewer = useOptionalUser();
  const owner = ownerId ?? viewer?.id;
  const { audience, error, loading } = useGroupAudience(owner, viewer);
  if (error) return <p className="hint">讀不到你所在的群組：{error}</p>;
  if (loading || !audience) return <p className="hint">正在確認你所在的群組…</p>;
  if (audience.groups.length === 0) {
    return (
      <Notice tone="warn">
        你還不在任何群組裡，選「群組」目前只有你看得到。請管理員在「設定 → 群組」把你加進群組。
      </Notice>
    );
  }
  return (
    <Notice>
      <p>這些群組的成員看得到：</p>
      <GroupList audience={audience} />
      <p className="hint mt-1">共 {audience.people} 人（含你）。群組由管理員在「設定」裡調整。</p>
    </Notice>
  );
}

/** 關鍵字詳情的「誰看得到」。`embedded` 是直接或間接用到它的組合關鍵字數量。 */
export function KeywordAudience({ keyword, embedded = 0 }: { keyword: Keyword; embedded?: number }) {
  return (
    <>
      <Readers keyword={keyword} />
      {embedded > 0 && keyword.visibility !== "public" && (
        <p className="hint mt-2">
          另外，用到它的 {embedded} 個組合關鍵字裡也有它的內容；看得到那些組合的人，一樣讀得到這份語法。
        </p>
      )}
    </>
  );
}

function Readers({ keyword }: { keyword: Keyword }) {
  const viewer = useOptionalUser();
  const mine = viewer?.id === keyword.owner.id;
  const owner = mine ? "你" : keyword.owner.display_name;
  if (keyword.visibility === "private") return <p className="audience-text">私人：只有{owner}看得到。</p>;
  if (keyword.visibility === "public") return <p className="audience-text">公開：所有登入的成員都看得到。</p>;
  return <GroupKeywordAudience keyword={keyword} owner={owner} viewer={viewer} />;
}

function GroupKeywordAudience({ keyword, owner, viewer }: { keyword: Keyword; owner: string; viewer: User | null }) {
  const { audience, error, loading } = useGroupAudience(keyword.owner.id, viewer);
  const lead = <p className="audience-text">群組：和{owner}在同一個群組的人看得到。</p>;
  if (error) {
    return (
      <>
        {lead}
        <p className="hint">讀不到群組名單：{error}</p>
      </>
    );
  }
  if (loading || !audience) return lead;
  if (audience.complete && audience.groups.length === 0) {
    return (
      <>
        {lead}
        <Notice tone="warn">
          {owner}目前不在任何群組裡，這份語法現在只有{owner}看得到。管理員把{owner}加進群組之後，同組的人就看得到。
        </Notice>
      </>
    );
  }
  return (
    <>
      {lead}
      <GroupList audience={audience} />
      <p className="hint mt-1">
        {audience.complete
          ? `共 ${audience.people} 人（含${owner}）。`
          : `你和${owner}同在上面的群組，所以看得到；${owner}其他群組的成員也看得到。`}
      </p>
    </>
  );
}
