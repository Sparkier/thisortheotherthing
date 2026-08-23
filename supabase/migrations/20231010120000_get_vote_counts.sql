CREATE OR REPLACE FUNCTION get_vote_counts(p_poll_id uuid)
RETURNS TABLE (choice text, count bigint)
LANGUAGE sql
AS $$
  SELECT choice, count(*)
  FROM votes
  WHERE poll_id = p_poll_id
  GROUP BY choice;
$$;
