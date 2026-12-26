# INSIGHTEDITOR portfolio

A static Minecraft portfolio. No database, no server, no paid services: your projects live in this folder and GitHub Pages hosts the result.

| Command | What it does |
| --- | --- |
| `npm install` | Once, after downloading the project |
| `npm run dev` | Site at http://localhost:3000, admin at http://localhost:3000/admin |
| `npm run build` | Builds the real website into `out` |
| `npm run preview` | Serves `out` the way GitHub Pages does, at http://localhost:4173 |
| `npm run check` | Checks your content files and names any mistake |

Needs Node.js 22.18 or newer.

## Add a project

### With the admin

1. Run `npm run dev` and open http://localhost:3000/admin
2. Add Project, choose a category, drop in the image or video (or paste a YouTube link), Publish.
3. The admin uploads it to GitHub by itself. The live site updates about 2 minutes later; the sidebar shows progress. Quick changes in a row go up together.

The admin runs only on this computer. GitHub Pages serves plain files and can't save anything, so the admin is left out of the published website.

### Import videos from this PC

Admin > Import from this PC. Open a folder, tick videos, choose a category, Import. Each video gets a smaller 1080p copy and a poster; the originals are only read. Videos over about 5 minutes don't fit GitHub's file limit, so use Google Drive for those.

This needs FFmpeg (free): `winget install Gyan.FFmpeg`

### Import from a Google Drive or YouTube link

Use this for long videos. They play in the site's pop-up and take no space on GitHub.

1. YouTube: the video can be Public or Unlisted. Drive: Share > General access > **Anyone with the link**. Copy the link.
2. Admin > Import from a link, paste it, choose a category, Publish. Title and picture are filled in for you.

The admin checks that visitors can play it and copies its picture. No Google password or API key is involved. If you later delete the video or make it private, it stops playing on the site. Google may also pause a Drive file that gets very many views in a short time.

### Fiverr orders

Admin > Fiverr orders links an order number to a project. Fiverr doesn't let websites play or fetch deliveries (its API is only for approved apps), so the video comes from your Downloads folder, a file or a link. Order numbers and client names are kept in `.private`, which is never pushed.

### By hand

1. Put the image in `public/images`, and a video file, if there is one, in `public/videos`.
2. Add an entry to `src/data/projects.json`:

```json
[
  {
    "id": "oblivion-smp-trailer",
    "title": "Oblivion SMP",
    "category": "trailers",
    "format": "long",
    "thumbnail": "/images/oblivion.jpg",
    "video": "https://www.youtube.com/watch?v=XXXXXXXXXXX",
    "description": "Season launch trailer.",
    "client": "Oblivion SMP",
    "type": "SMP trailer",
    "duration": "1:20",
    "date": "2026-12-01",
    "featured": true,
    "published": true,
    "order": 1
  }
]
```

| Field | Notes |
| --- | --- |
| `id` | Required. Unique; small letters, numbers and dashes. |
| `title` | Required. |
| `category` | Required. `cinematics`, `long-form`, `thumbnails`, `trailers` or `short-form`. |
| `thumbnail` | `/images/...` Required for thumbnails, optional for YouTube videos. |
| `video` | `/videos/...mp4`, or a YouTube, Vimeo, Streamable, Google Drive or .mp4 link. |
| `preview` | A short clip that plays on hover, with sound where the browser allows it. The admin makes it; leave it out. |
| `silent` | `true` when the video has no sound: in Cinematics, the Calm theme plays with it. The admin sets it. |
| `music` | Background music: `calm`, `dark`, `epic`, `adventure`, `chill` or `none`. The files are in `public/audio` and were made for this site. |
| `format` | Server trailers only: `short` or `long`. |
| `youtube` | Adds a "Watch on YouTube" button when `video` is something else. |
| `description`, `client`, `type`, `duration`, `date` | Optional. |
| `featured` | `true` puts it first in its section on the home page. |
| `published` | `false` keeps it off the website. |
| `order` | Lower numbers come first. |

3. Run `npm run check`.

Other content: `src/data/site.json` (name, bio, links, contact) and `src/data/categories.json` (section names and texts).

You never need to resize images. The build makes small WebP copies in five sizes and uses those.

## Put it online

You need a free GitHub account.

1. On GitHub, create a **public** repository named exactly `YOUR-USERNAME.github.io` (with your own username). Leave it empty. Any other name also works; the address is then `YOUR-USERNAME.github.io/REPOSITORY`.
2. Upload this folder. The easiest way is [GitHub Desktop](https://desktop.github.com):
   - File > Add local repository > choose this folder > "create a repository", then Commit to main.
   - Repository > Repository settings > Remote: paste `https://github.com/YOUR-USERNAME/YOUR-USERNAME.github.io.git`
   - Publish / Push origin.
3. On GitHub: Settings > Pages > Build and deployment > Source: **GitHub Actions**.
4. Actions tab > "Deploy to GitHub Pages" > Run workflow. (The first automatic run fails if it started before step 3.)

With Git in a terminal, step 2 is:

    git init -b main
    git add .
    git commit -m "Portfolio"
    git remote add origin https://github.com/YOUR-USERNAME/YOUR-USERNAME.github.io.git
    git push -u origin main

From then on, every push to `main` builds and publishes the site. The workflow (`.github/workflows/deploy.yml`) works out the address by itself. If content has a mistake, the build stops, names it, and the old version stays online.

## Contact form

A static site can't receive messages itself, so the form uses what you set up in Admin > Site details:

- **Nothing set:** it copies the visitor's brief and opens your Fiverr page.
- **Public email:** it opens an email draft to you. The address is visible to everyone.
- **Web3Forms key:** messages go straight to your inbox. Get a free key at https://web3forms.com (250 messages a month). This kind of key is made to be public.

## Limits to know

- The repository is public, so everyone can see its files. The admin uploads published projects only; drafts and Fiverr order details stay on this computer. If you push by hand with `git add .`, drafts go along.
- GitHub refuses files over 100 MB, and a Pages site may be 1 GB with about 100 GB of traffic a month. Put long videos on Google Drive or YouTube.
- Decap CMS isn't included: on GitHub Pages it needs a separate login server. The local admin does the same job without one.

## Where things are

- `src/data`: all content
- `src/components/site`: public site. `transition.tsx` is the page change, `viewer.tsx` the preview window, `galleries.tsx` the five layouts
- `src/app/globals.css`: colours, corner radius, card and motion styles
- `src/lib/voxel-scene.ts`: the hero world
- `src/app/admin`, `src/components/admin`: the local admin (`*.local.tsx` files are never published)
- `tools`: content check, build clean-up, preview server
