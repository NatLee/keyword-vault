import type { Group, Role } from "../types";

/** 讓一份「群組」語法被看見的一個群組 */
export interface AudienceGroup {
  id: number;
  name: string;
  /** 群組裡還能登入的人數 */
  people: number;
}

/** 一份「群組」語法有誰看得到。 */
export interface GroupAudience {
  /** 擁有者所在、而且看的人知道的群組 */
  groups: AudienceGroup[];
  /** 這些群組裡還能登入的人，不重複，含擁有者 */
  people: number;
  /**
   * 看的人是不是知道擁有者的全部群組。擁有者本人和管理員知道；
   * 其他人從 `/groups` 只拿得到自己所在的群組，所以只知道和擁有者共同的那幾個。
   */
  complete: boolean;
}

const active = (member: Group["members"][number]) => member.active !== false;

/**
 * 從 `/groups` 的回應算出「群組」語法的讀者。
 * 規則和後端一樣：和擁有者在同一個群組的人看得到。
 */
export function groupAudience(groups: Group[], ownerId: number, viewer: { id: number; role: Role }): GroupAudience {
  const owned = groups.filter((g) => g.members.some((m) => m.id === ownerId));
  const people = new Set<number>();
  for (const group of owned) {
    for (const member of group.members) if (active(member)) people.add(member.id);
  }
  return {
    groups: owned.map((g) => ({ id: g.id, name: g.name, people: g.members.filter(active).length })),
    people: people.size,
    complete: viewer.id === ownerId || viewer.role === "admin",
  };
}
