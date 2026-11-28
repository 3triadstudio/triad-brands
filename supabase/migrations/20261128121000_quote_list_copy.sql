-- The storefront calls the selection a "quote list" everywhere (product cards,
-- product page, the header list). Published page copy saved before that still
-- told shoppers to "add items to your cart". Rewrite it in the published
-- documents and in the editor drafts, so the next publish doesn't bring the
-- old wording back.
UPDATE public.page_published_content
SET document = replace(
	replace(document::text, 'add items to your cart', 'add items to your quote list'),
	'to the cart,',
	'to your quote list,'
)::jsonb,
published_at = now()
WHERE document::text LIKE '%add items to your cart%'
	 OR document::text LIKE '%to the cart,%';

UPDATE public.page_content
SET draft = replace(
	replace(draft::text, 'add items to your cart', 'add items to your quote list'),
	'to the cart,',
	'to your quote list,'
)::jsonb,
published = replace(
	replace(published::text, 'add items to your cart', 'add items to your quote list'),
	'to the cart,',
	'to your quote list,'
)::jsonb
WHERE draft::text LIKE '%add items to your cart%'
	 OR draft::text LIKE '%to the cart,%'
	 OR published::text LIKE '%add items to your cart%'
	 OR published::text LIKE '%to the cart,%';
