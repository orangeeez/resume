// Builds the EN and UK resumes with HackMyResume (theme "modern") and prints PDFs with headless Chrome.
// Usage: node build.js   (needs Node.js and Google Chrome; set CHROME to override the Chrome path)
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const OUT = 'out/2026';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const LANGS = [
  { code: 'en', src: 'resume.json', index: 'index.html', pdf: 'andrewryzhkov.pdf', labels: {} },
  {
    code: 'uk', src: 'resume.uk.json', index: 'index.uk.html', pdf: 'andrewryzhkov-uk.pdf', lang: 'uk',
    labels: {
      info: 'Про мене', skills: 'Навички', employment: 'Досвід роботи', education: 'Освіта',
      samples: 'Проєкти', reading: 'Читаю', recognition: 'Сертифікати та нагороди', interests: 'Інтереси',
      present: 'дотепер', current: 'нині', advanced: 'просунутий', intermediate: 'середній',
    },
  },
];

// Translates the theme's hard-coded English labels.
function localize(text, labels) {
  if (!Object.keys(labels).length) return text;
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  for (const key of ['info', 'skills', 'employment', 'education', 'samples', 'reading', 'recognition', 'interests']) {
    text = text.replace(new RegExp(`<h2>${key}</h2>`, 'gi'), `<h2>${labels[key]}</h2>`);
    text = text.replace(new RegExp(`^## ${key}$`, 'gmi'), `## ${labels[key].toUpperCase()}`);
    text = text.replace(new RegExp(`^${key.toUpperCase()}$`, 'gm'), labels[key].toUpperCase());
    text = text.replace(new RegExp(`^${cap(key)}$`, 'gm'), labels[key]);
  }
  return text
    .replace(/— Present/g, `— ${labels.present}`)
    .replace(/- Present/g, `- ${labels.present}`)
    .replace(/>Current</g, `>${labels.current}<`)
    .replace(/title="advanced"/g, `title="${labels.advanced}"`)
    .replace(/title="intermediate"/g, `title="${labels.intermediate}"`);
}

for (const l of LANGS) {
  const dir = path.join(OUT, l.code);
  fs.mkdirSync(dir, { recursive: true });
  execFileSync('npx', ['-y', 'hackmyresume@1.9.0-beta', 'build', l.src, 'TO', path.join(dir, 'resume.all'), '-t', 'modern', '-p', 'none'],
    { stdio: 'inherit', shell: true });

  for (const f of ['resume.html', 'resume.png.html', 'resume.md', 'resume.txt']) {
    const p = path.join(dir, f);
    if (!fs.existsSync(p)) continue;
    let t = localize(fs.readFileSync(p, 'utf8'), l.labels);
    if (l.lang && f.endsWith('.html')) t = t.replace(/<html>/, `<html lang="${l.lang}">`);
    fs.writeFileSync(p, t);
  }

  // PDF: the theme's print styles apply when <body> has class "pdf"; A4 at 75% matches the old wkhtmltopdf output.
  const html = fs.readFileSync(path.join(dir, 'resume.html'), 'utf8');
  const pdfHtml = path.resolve(dir, 'resume.pdf.html');
  // Page breaks: keep each section heading (and its icon) with the first entry, and never split an entry.
  const printCss = `<style>
      @page { size: A4; margin: 12mm 0; }
      html { zoom: 0.75; }
      #main > #container > section > header { position: relative; break-inside: avoid; break-after: avoid; }
      #main > #container > section#summary > header { position: static; }
      section > div { break-inside: avoid; }
      hr { break-after: avoid; }
    </style>
    </head>`;
  fs.writeFileSync(pdfHtml, html.replace('<body>', '<body class="pdf">').replace('</head>', printCss));
  const pdf = path.resolve(dir, 'resume.pdf');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'resume-chrome-'));
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', `--user-data-dir=${profile}`, '--no-pdf-header-footer',
    '--virtual-time-budget=5000', `--print-to-pdf=${pdf}`, 'file:///' + pdfHtml.replace(/\\/g, '/')], { stdio: 'inherit' });

  fs.copyFileSync(path.join(dir, 'resume.html'), l.index);
  fs.copyFileSync(pdf, l.pdf);
  console.log(`${l.code}: ${l.index}, ${l.pdf}`);
}
