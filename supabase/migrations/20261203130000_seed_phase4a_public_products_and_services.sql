-- Seed the current approved Phase 4A public product/service copy so enabling the CMS does not empty the site.
-- Images remain sourced from existing public assets by matching stable product slugs.
insert into public.cms_content (content_type, slug, title, summary, content_data, status, publish_at)
values
  (
    'product',
    'electric-current-correctors',
    'VoltShield capacitor-based products',
    'VoltShield devices are supplied in 30 µF, 60 µF, and 120 µF variants, subject to product specifications and appropriate application.',
    '{"category":"Capacitor-based products","body":"VoltShield devices are supplied in 30 µF, 60 µF, and 120 µF variants, subject to product specifications and appropriate application."}'::jsonb,
    'published', now()
  ),
  (
    'product',
    'capacitor-banks-power-factor-correction',
    'Capacitor banks and power factor correction equipment',
    'Modern Life Network supplies capacitor banks and power factor correction equipment. Selection depends on measured demand, operating conditions, and system design.',
    '{"category":"Power-management equipment","body":"Modern Life Network supplies capacitor banks and power factor correction equipment. Selection depends on measured demand, operating conditions, and system design."}'::jsonb,
    'published', now()
  ),
  (
    'service',
    'power-factor-correction-solutions',
    'Power factor correction solutions',
    'Supply and guidance on capacitor banks and power factor correction equipment for eligible loads. Selection depends on measured demand, operating conditions, and system design.',
    '{}'::jsonb, 'published', now()
  ),
  (
    'service',
    'electrical-assessment-and-load-evaluation',
    'Electrical assessment and load evaluation',
    'An initial review of electrical loads, equipment usage, existing power factor where measurable, and site requirements to help determine suitable solutions.',
    '{}'::jsonb, 'published', now()
  ),
  (
    'service',
    'installation-and-technical-support',
    'Installation and technical support',
    'Coordination of qualified electrical personnel, including basic system checks, commissioning support, product orientation, and after-sales assistance.',
    '{}'::jsonb, 'published', now()
  ),
  (
    'service',
    'product-supply-and-customer-education',
    'Product supply and customer education',
    'Product sourcing and supply, distribution, customer education, and technical product presentations for residential, commercial, and selected industrial applications.',
    '{}'::jsonb, 'published', now()
  )
on conflict (content_type, slug) do nothing;
