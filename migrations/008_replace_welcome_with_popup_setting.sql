-- Replace legacy 'welcome' site setting with 'popup' setting
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'site_settings'
  ) THEN
    DELETE FROM public.site_settings WHERE section_key = 'welcome';

    INSERT INTO public.site_settings (section_key, data, updated_at)
    VALUES (
      'popup',
      '{"enabled":false,"imageUrl":"","href":""}'::jsonb,
      NOW()
    )
    ON CONFLICT (section_key) DO NOTHING;
  END IF;
END $$;
