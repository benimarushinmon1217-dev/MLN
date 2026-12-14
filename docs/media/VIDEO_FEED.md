# MLN video feed

Add clips to src/content/video-collection.json in display order. Each entry needs a stable unique id, title, detail, src (/videos/*.mp4), and orientation (portrait or landscape); poster is optional. Put a web-optimized MP4 under public/videos. The export asset planner reads the same catalog, so no second video allowlist needs updating. Local exported assets must fit the existing 25 MiB limit; compress larger originals first.

The feed mounts at most three video elements (current and immediate neighbors), plays only the visible clip, pauses on tab hiding, and unmounts on close. Native scroll snapping supports touch, wheel and keyboard navigation. It ends at the last item. No automatic replay loop or synthetic content is added.

The catalog is bundled for static export. For hundreds of clips, add a paginated metadata service and cursor-based catalog loading; the current/neighbor player window can remain. Uploaded media still requires the normal publication and export review.
