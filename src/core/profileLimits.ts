// 프로필 이름 길이 한도. storage.ts(검증)와 profiles.ts(편집)가 함께 쓴다.
// profiles.ts가 storage.ts를 불러오므로, 서로 불러오지 않게 따로 둔다.
export const MAX_NAME = 8;
