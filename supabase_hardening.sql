-- 점수 위변조 방지용 제약조건 (Supabase SQL Editor에서 실행)

alter table public.scores
  add constraint scores_correct_le_total check (correct <= total),
  add constraint scores_total_positive check (total > 0 and total <= 100),
  add constraint scores_correct_nonneg check (correct >= 0),
  add constraint scores_accuracy_range check (accuracy >= 0 and accuracy <= 100),
  add constraint scores_nickname_length check (char_length(nickname) between 1 and 30);
