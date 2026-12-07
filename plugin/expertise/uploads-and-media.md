---
name: uploads-and-media
description: Files users upload and the server decodes: images, SVG, video through ffmpeg, thumbnails and the junk that fills storage. Use before writing or changing an upload route, a file-type check, an image resize or thumbnail, an SVG import, a video transcode or poster frame, where uploaded files are stored and served from, or how much an account may upload.
---

# Uploads and media: a file is a program for the decoder that opens it

**As of:** 2026-12-07

**Paths:** `uploads/`, `upload/`, `*upload*`, `*Upload*`, `media/`, `*thumbnail*`, `*Thumbnail*`, `*ffmpeg*`, `*transcode*`, `*Transcode*`

**Stack:** `sharp`, `multer`, `busboy`, `formidable`, `@fastify/multipart`, `fluent-ffmpeg`, `ffmpeg-static`, `@ffmpeg-installer/ffmpeg`, `jimp`, `gm`, `file-type`

**If today is more than 180 days past `**As of:**`, say so in one line before relying on a library default or a decoder option, and keep going.** Re-check a dated fact against its source before it decides anything.

**A project skill on the same topic wins** where the two disagree. A file fetched from a URL a user gave (import from a link, a remote thumbnail) is SSRF first, and bounded fetches are `esq:web-security`'s; the queue, retries and shutdown of the worker that decodes are `esq:background-jobs`'; what a free account may publish or host publicly is `esq:credits-and-abuse`'s. This module owns what the server accepts as a file, how it decodes it, and how it serves it back.

An upload bug never shows with the author's own photos: they are small, well-formed and what their extension says. It shows when a file lies about its type, declares a billion pixels, carries an XML entity, or is a playlist named `.mp4`, and the decoder does exactly what the file asks. Each rule below says how to send that file first.

**These rules are documented, not yet tested in a shipped project.** They follow the OWASP File Upload cheat sheet, the sharp documentation and ffmpeg's protocol and format documentation, checked on the date above. Every *check* is a file sent to the project's own development server, never to a deployed service. Treat each as a hypothesis to prove on the first upload route that relies on it.

## What the file is

- **The type comes from the bytes, against an allow-list, never from the extension or the client's `Content-Type`.** *Why:* both are chosen by the sender, so a renamed file reaches whichever decoder its real bytes select; a format-mismatched image (a TIFF or PSD named `.jpg`) wakes a loader the product never meant to expose ([OWASP File Upload](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html), checked 2026-12-07, which also calls the magic number alone insufficient). *Fix:* read the signature (`file-type` or the decoder's own metadata call), accept only the formats the feature needs, and confirm the decoder agrees by decoding under the limits below; the stored name is a server-generated id, never the user's filename. *Check:* upload a PNG renamed `.jpg`, a text file renamed `.png` and a TIFF named `.jpg` to an endpoint that accepts JPEG only; all three are refused before any resize runs.
- **Only the loaders the product needs can run.** *Why:* libvips, ImageMagick and ffmpeg each ship decoders for dozens of formats, old codecs included, and every one is attack surface whether the product uses it or not. *Fix, conditional on sharp (0.32.4 and later):* `sharp.block({ operation: ['VipsForeignLoad'] })` at startup, then `sharp.unblock` for the loaders the feature accepts (`VipsForeignLoadJpegBuffer`, `VipsForeignLoadPngBuffer`, …) ([sharp utilities](https://sharp.pixelplumbing.com/api-utility), checked 2026-12-07); `VIPS_BLOCK_UNTRUSTED` is an additional layer only, never a substitute: it blocks the loaders libvips flags untrusted, and leaves HEIF, TIFF and every other unflagged loader running; with ImageMagick, a `policy.xml` that disables every coder not on the list; with ffmpeg, a build or an input allow-list without legacy codecs the product never needs (see the video section). *Check:* a HEIF or TIFF uploaded to a JPEG/PNG-only route fails at the loader, not later.

## Limits before decoding

- **Pixel count, dimensions and byte size are bounded before the decoder allocates.** *Why:* a small file can declare a huge canvas (a decompression bomb); decoding it takes gigabytes of memory and the process with it, and a crafted HEIF or AVIF header can do the same with a few kilobytes. *Fix:* a request-size cap at the upload parser (`limits.fileSize` in multer, busboy or `@fastify/multipart`); conditional on sharp, keep `limitInputPixels` (default 268402689, about 16384 × 16384) or lower it to what the product shows, keep `failOn: 'warning'` for untrusted input, and never set `unlimited: true` ([sharp constructor](https://sharp.pixelplumbing.com/api-constructor), checked 2026-12-07); read the declared dimensions from metadata first and refuse before resizing. *Check:* upload a small PNG declaring 50000 × 50000 pixels; it is refused with a 4xx and the process's memory does not climb.

## SVG

- **An SVG is an XML document with scripts, and is never decoded or served as a trusted image.** *Why:* rasterising it with entity or external-reference resolution reads local files or makes the server fetch URLs, nested entities exhaust memory, and an SVG served inline from the app's own origin runs its script with the user's session. *Fix:* refuse SVG where the feature does not need vectors; otherwise rasterise it with a renderer that resolves no external entity or reference (conditional on sharp: its librsvg loader under the pixel limit above), or sanitise it with an allow-list sanitizer and serve it from the separate user-content domain below with `Content-Security-Policy: default-src 'none'`, never inline on the app's origin. *Check:* upload an SVG with a `<script>` and one with an external entity; the first never runs on the app's origin, the second is refused or rendered without the reference resolved.

## Video through ffmpeg

- **ffmpeg reads an upload with its format and protocols fixed, so a file cannot tell it where to connect.** *Why:* ffmpeg probes the content, not the name, and an HLS playlist or a concat list named `.mp4` makes the demuxer open the URLs inside it: the thumbnail generator then connects to internal addresses or scans ports from the server. All protocols are allowed by default ([ffmpeg protocols](https://ffmpeg.org/ffmpeg-protocols.html), [ffmpeg formats](https://ffmpeg.org/ffmpeg-formats.html), both checked 2026-12-07). *Fix:* pass the upload as a local file with `-protocol_whitelist file` and `-format_whitelist` naming the containers the product accepts (`mov,mp4,m4a,3gp,3g2,mj2,matroska,webm`), never `hls`, `concat` or a network protocol for user input; force the input format with `-f` once the bytes have been identified; run it in the isolated process below, with no network where the platform allows. *Check:* upload a text playlist renamed `.mp4` whose entry points at a development listener; ffmpeg refuses it and the listener receives nothing.

## Decoding apart from the API

- **Decoding runs in a separate process with memory and time limits, so a crafted file kills a worker, not the API.** *Why:* a decoder crash in a native library (a malformed HEIF, AVIF or legacy AVI codec) takes down the whole Node process with every request in it, and a slow decode holds the event loop's thread pool. *Fix:* hand the decode to a worker process or container with a memory ceiling, a CPU-time or wall-clock timeout and no secrets in its environment; the API answers "processing" and reads the result. The queue, its retries and its dead letters are `esq:background-jobs`'; a file that crashes the decoder is a failure no retry fixes. *Check:* make the worker decode a file that times out (or kill it mid-decode); the API keeps answering, and the job is marked failed, not retried forever.
- **The decoders are kept patched.** *Why:* image and video libraries (libvips, libheif, libwebp, ImageMagick, ffmpeg) are bundled native code, often pinned inside a package or a base image, and their memory-safety fixes arrive only with an upgrade. *Fix:* the sharp, ffmpeg-static or base-image version is upgraded with its upstream security releases, and the dependency audit covers native binaries (the audit itself is `esq:web-security`'s). *Check:* the deployed libvips and ffmpeg versions (`sharp.versions`, `ffmpeg -version`) match the latest security release of their line.

## Serving what users uploaded

- **User files are served from a separate domain, typed and never sniffed.** *Why:* a file served from the app's origin with a guessable type runs as HTML or SVG with the user's cookies; a browser that sniffs content can turn an "image" into a page. *Fix:* a separate registrable domain (or a storage bucket's domain) for user content, `X-Content-Type-Options: nosniff`, the `Content-Type` the server determined, and `Content-Disposition: attachment` for anything that is not an image the app itself produced. *Check:* upload an HTML file disguised as an image and open its URL; it downloads or renders as an image, never as a page on the app's origin.

## How much an account may upload

- **Uploads are bounded per account and per period, in count and in bytes.** *Why:* without a quota, a script fills storage with junk (thousands of uploads from one free account), the bill grows and backups slow; a public upload becomes free hosting. *Fix:* a per-account quota in files and bytes, lower for new or free accounts, checked before the upload is accepted, plus the per-IP and per-account rate limit on the route (`esq:web-security`); what a free account may then publish publicly is `esq:credits-and-abuse`'s. *Check:* script uploads from one new account past its quota; the one past it is refused with a clear error and nothing is stored.
