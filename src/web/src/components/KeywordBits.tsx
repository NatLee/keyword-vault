import { Combine, Globe, Lock, Star, Users } from "lucide-react";
import { Link } from "react-router";
import { VISIBILITY_HINT, VISIBILITY_LABEL } from "../lib/format";
import type { Keyword, Visibility } from "../types";
import { Badge, type BadgeTone } from "./ui";

const VISIBILITY_STYLE: Record<Visibility, { tone: BadgeTone; icon: typeof Lock }> = {
  private: { tone: "neutral", icon: Lock },
  group: { tone: "sky", icon: Users },
  public: { tone: "green", icon: Globe },
};

export function VisibilityBadge({ visibility }: { visibility: Visibility }) {
  const { tone, icon: Icon } = VISIBILITY_STYLE[visibility];
  return (
    <Badge tone={tone} title={VISIBILITY_HINT[visibility]}>
      <Icon className="size-4" />
      {VISIBILITY_LABEL[visibility]}
    </Badge>
  );
}

export function CombinationBadge() {
  return (
    <Badge tone="brand" title="用其他關鍵字組起來的">
      <Combine className="size-4" />
      組合
    </Badge>
  );
}

/** 用編號引用關鍵字時的樣子：`#3` */
export function RefChip({ id }: { id: number }) {
  return <span className="ref-chip">#{id}</span>;
}

export function KeywordBadges({ keyword }: { keyword: Keyword }) {
  return (
    <>
      {keyword.is_combination && <CombinationBadge />}
      <VisibilityBadge visibility={keyword.visibility} />
    </>
  );
}

/** 標籤不加 `#`：`#3` 留給關鍵字編號 */
export function TagLink({ tag }: { tag: string }) {
  return (
    <Link to={`/keywords?tag=${encodeURIComponent(tag)}`} className="tag-link" title={`看「${tag}」這一冊`}>
      {tag}
    </Link>
  );
}

export function FavoriteButton({
  favorite,
  onToggle,
  withLabel,
}: {
  favorite: boolean;
  onToggle: () => void;
  withLabel?: boolean;
}) {
  return (
    <button
      type="button"
      className={`btn ${withLabel ? "btn-secondary" : "btn-ghost px-2"}`}
      onClick={onToggle}
      aria-pressed={favorite}
      title={favorite ? "取消收藏" : "收藏"}
    >
      <Star className={`size-4 ${favorite ? "fill-amber-400 text-amber-600 dark:text-amber-400" : "text-muted"}`} />
      {withLabel ? (favorite ? "已收藏" : "收藏") : <span className="visually-hidden">{favorite ? "取消收藏" : "收藏"}</span>}
    </button>
  );
}
