export const memberLabels = { CANDIDATE: '選考中', OFFERED: '内定者', EMPLOYEE: '社員' } as const
export type MemberStatus = keyof typeof memberLabels
export type MemberView = { id: string; name: string; email: string; bio: string; status: MemberStatus; onboarded: boolean }

export const terms = 'このコミュニティは、選考中の方、内定者、社員が交流するためのサービスです。第三者の個人情報や機密情報、個別の選考内容を、本人や会社の許可なく投稿しないでください。招待コードは第三者に共有しないでください。'
export const privacy = '氏名・メールアドレスはアカウント管理と本人確認に使用します。候補者の氏名やメールアドレス、選考状況は他の候補者へ公開しません。退会後のデータの保持・削除は運営者が定める方針に従います。このプレビューの投稿やデザイン設定は同じブラウザ内に保存されます。'
