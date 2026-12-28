# Third-party notices

This file records the third-party design resources used by the Belladona overview mock. It is not a
license grant for Kamelod Design Language (KDL) itself.

## Kamelod Design Language

- Source: KDL 2.0.0-dev.1, canonical repository.
- `native.css`: exact byte copy of `dist/css/native.css` at commit
  `6cd17aac8506272f8413b7bb396633d7d1e8ab51`; SHA-256
  `0e8bb8c2c785989f8079033cef59e802196e2b06181995306e9b45520cb2d206`.
- `components.css`: local adaptation of KDL `examples/shared/reference.css` and the application
  shell, card, metric, table, badge, button, progress and icon contracts, read from the KDL checkout
  at commit `e805964`. It is a derived product layer, not a canonical KDL distribution.
- License status: `owner-authorized` for Belladona. The product owner confirmed that KDL is their own
  design system and authorized this use. The upstream `LICENSE.md` remains an internal-use policy;
  this does not relicense KDL or grant redistribution rights to third parties.

## Fonts

The following variable fonts were copied from KDL `assets/fonts/` and are served from
`apps/web/public/kdl/fonts/`. They are licensed under the SIL Open Font License, Version 1.1. Full
license texts are stored beside each font.

- Space Grotesk. Copyright 2020 The Space Grotesk Project Authors
  (https://github.com/floriankarsten/space-grotesk). OFL-1.1. See
  `apps/web/public/kdl/fonts/space-grotesk.LICENSE.txt`.
- Instrument Sans. Copyright 2022 The Instrument Sans Project Authors
  (https://github.com/Instrument/instrument-sans). OFL-1.1. See
  `apps/web/public/kdl/fonts/instrument-sans.LICENSE.txt`.
- Source Code Pro. Copyright 2010, 2012 Adobe Systems Incorporated
  (http://www.adobe.com/), with Reserved Font Name 'Source'. OFL-1.1. See
  `apps/web/public/kdl/fonts/source-code-pro.LICENSE.txt`.

The pinned acquisition details, source URLs, versions, axes and hashes are recorded in
`apps/web/public/kdl/fonts/PROVENANCE.json`.

The product interface and legal documents use two further families, downloaded at build time by
`next/font/google` and served by the app. Both are licensed under the SIL Open Font License,
Version 1.1.

- Inter. Copyright 2016 The Inter Project Authors (https://github.com/rsms/inter). OFL-1.1.
- Source Serif 4. Copyright 2014 - 2023 Adobe (http://www.adobe.com/), with Reserved Font Name
  'Source'. OFL-1.1. See https://github.com/adobe-fonts/source-serif.

## Lucide icons

Selected icon paths were derived from `lucide-static` 1.82.0, published by the Lucide project at
https://github.com/lucide-icons/lucide, under the ISC license. The icons are inlined in the overview
feature with unchanged path geometry. The full license text is stored at
`design-system/kamelod/LUCIDE_LICENSE.txt`.

ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
