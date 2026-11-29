# ADM brand assets

Copied from the workspace Design repository, `Resource/Logos/` (baseline `e06bd43`).
Keep these local copies independent of sibling application builds.

| Local asset | Canonical source | Context |
| --- | --- | --- |
| `../axo-logo.svg` | `base/adaptive/logo-compact-background.svg` | Connector fallback |
| `logo-compact-transparent.svg` | `base/adaptive/logo-compact-transparent.svg` | Adaptive asset |
| `logo-spacious-transparent.svg` | `base/adaptive/logo-spacious-transparent.svg` | Adaptive asset |
| `logo-spacious-background.svg` | `base/adaptive/logo-spacious-background.svg` | Image fixtures |
| `logo-*-{light,dark}.svg` | `base/logo-*-{light,dark}.svg` | Fixed-color assets selected by `AxoLogoSimple` |
| `../favicon.svg`, `../favicon.ico` | `web/favicon.svg`, `web/favicon.ico` | Browser icon; platform exports retain their own outline |

`AxoLogoSimple` chooses composition explicitly for each context. All sizes within
that context retain the same composition. The component reads `html[data-theme]`
to select a fixed-color SVG, so manual light/dark preferences work in Safari
even when they differ from the operating system. The browser favicon follows
browser appearance independently.

Base SVG backgrounds are square. Their callers own border radius and clipping;
the 40 px authentication tile uses `--radius-lg`, while connector fallbacks use
25% of their display size. Preserve source geometry, palette and canvas padding
when refreshing these copies. Third-party logos and user-uploaded icons keep
their own artwork.
