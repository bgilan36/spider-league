CREATE TABLE public.feedback_submissions (
 id uuid PRIMARY KEY,
 user_id uuid NOT NULL,
 message text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 sent_at timestamptz,
 email_id text
);
GRANT SELECT ON public.feedback_submissions TO authenticated;
GRANT ALL ON public.feedback_submissions TO service_role;
ALTER TABLE public.feedback_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can read feedback" ON public.feedback_submissions FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
