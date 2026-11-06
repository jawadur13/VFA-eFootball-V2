-- SVG can carry script, and the media bucket is public (L2). Drop it from the
-- allowed types. This affects future uploads only: objects already in the
-- bucket are not touched, and existing SVG crests keep being served.

update storage.buckets
   set allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/avif']
 where id = 'media';
