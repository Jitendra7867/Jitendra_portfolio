const theme = document.querySelector('#theme-toggle');
function applyTheme(value) {
    document.documentElement.dataset.theme = value;
    theme.textContent = value === 'dark' ? '☀' : '☾';
}
try { applyTheme(localStorage.getItem('theme') === 'light' ? 'light' : 'dark'); }
catch { applyTheme('dark'); }
theme.onclick = () => {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    try { localStorage.setItem('theme', document.documentElement.dataset.theme); }
    catch { /* Storage is optional. */ }
};

const menu = document.querySelector('#menu');
const toggle = document.querySelector('.mobile-menu-btn');
function showMenu(open) {
    menu.classList.toggle('active', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? '×' : '☰';
}
document.addEventListener('click', event => showMenu(toggle.contains(event.target) && !menu.classList.contains('active')));
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.classList.contains('active')) {
        showMenu(false);
        toggle.focus();
    }
});

const links = [...menu.querySelectorAll('a[href^="#"]')];
const sections = [...document.querySelectorAll('main > section, footer')];
const labels = ['Intro','About me','What I do','Approach','Skills','Selected work','Education','Process','Current focus','Strengths','Contact','Footer'];
const rail = document.querySelector('#rail');
const [previous, next] = rail.querySelectorAll('button');
const dots = sections.map((section, i) => {
    const label = String(i + 1).padStart(2, '0') + ' ' + labels[i];
    const dot = document.createElement('a');
    dot.href = '#' + section.id;
    dot.setAttribute('aria-label', label);
    dot.dataset.label = label;
    rail.querySelector('div').append(dot);
    if (i && section.querySelector('h2')) section.querySelector('h2').dataset.label = label;
    return dot;
});
let index = -1;
function markSection() {
    const distance = document.documentElement.scrollHeight - innerHeight;
    document.documentElement.style.setProperty('--progress', (100 * scrollY / Math.max(distance, 1)) + '%');
    const active = scrollY >= distance - 2 ? sections.length - 1 :
        Math.max(0, sections.findLastIndex(section => section.getBoundingClientRect().top <= innerHeight * .36));
    if (active === index) return;
    index = active;
    previous.disabled = index === 0;
    next.disabled = index === sections.length - 1;
    const parent = ['home','about','build','build','skills','projects','education','projects','education','about','contact','contact'];
    for (const link of [...dots, ...links]) {
        const selected = link === dots[index] || (links.includes(link) && link.hash === '#' + parent[index]);
        link.classList.toggle('active', selected);
        if (selected) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
    }
}
previous.onclick = () => sections[index - 1]?.scrollIntoView();
next.onclick = () => sections[index + 1]?.scrollIntoView();
window.addEventListener('scroll', markSection, { passive: true });
window.addEventListener('resize', markSection);
new ResizeObserver(markSection).observe(document.body);

const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
function updateTime() { document.querySelector('time').textContent = clock.format(new Date()); }
updateTime();
setInterval(updateTime, 15000);
const strip = document.querySelector('.ticker');
const repeat = strip.firstElementChild.cloneNode(true);
repeat.setAttribute('aria-hidden', 'true');
strip.append(repeat);

const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const fine = matchMedia('(any-hover: hover) and (any-pointer: fine)');
const brackets = document.querySelector('#brackets');
let x, y, tx, ty, frame;
function follow() {
    x += (tx - x) * .32;
    y += (ty - y) * .32;
    brackets.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    frame = Math.hypot(tx - x, ty - y) > .2 ? requestAnimationFrame(follow) : 0;
}
function hideBrackets() {
    brackets.hidden = true;
    cancelAnimationFrame(frame);
    frame = 0;
}
function point(event) {
    if (!motion.matches || !fine.matches || event.pointerType !== 'mouse' ||
        event.target.closest('input,textarea,select')) return hideBrackets();
    tx = event.clientX;
    ty = event.clientY;
    if (brackets.hidden) { x = tx; y = ty; }
    brackets.hidden = false;
    brackets.classList.toggle('over', Boolean(event.target.closest('a,button,summary')));
    brackets.classList.toggle('down', Boolean(event.buttons));
    if (!frame) follow();
}
for (const type of ['pointermove','pointerdown','pointerup']) document.addEventListener(type, point);
document.documentElement.addEventListener('pointerleave', hideBrackets);
window.addEventListener('blur', hideBrackets);
document.addEventListener('keydown', hideBrackets);
fine.addEventListener('change', hideBrackets);
motion.addEventListener('change', hideBrackets);

const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (motion.matches) entry.target.classList.add('entered');
        reveal.unobserve(entry.target);
    }
});
document.querySelectorAll('.section-title,.columns > *, .skill-category,.project-card,.stat-card').forEach(el => reveal.observe(el));

const filters = document.querySelector('.filters');
const search = filters.querySelector('input');
const technology = filters.querySelector('select');
const projects = [...document.querySelectorAll('.project-card')].map(card => ({
    card,
    text: card.querySelector('.project-info').textContent.toLowerCase(),
    tags: [...card.querySelectorAll('.project-tech span')].map(tag => tag.textContent)
}));
const tags = new Set(projects.flatMap(project => project.tags));
for (const tag of [...tags].sort()) technology.add(new Option(tag, tag));

const tagButtons = [...document.querySelectorAll('.project-tech span')].map(span => {
    const button = document.createElement('button');
    button.textContent = span.textContent;
    button.setAttribute('aria-label', 'Filter by ' + button.textContent);
    button.onclick = () => {
        technology.value = technology.value === button.textContent ? '' : button.textContent;
        filterProjects();
        technology.focus({ preventScroll: true });
        document.querySelector('#projects').scrollIntoView();
    };
    span.replaceWith(button);
    return button;
});

function filterProjects() {
    for (const button of tagButtons) {
        button.setAttribute('aria-pressed', String(technology.value === button.textContent));
    }
    let count = 0;
    for (const {card, text, tags} of projects) {
        card.hidden = !text.includes(search.value.trim().toLowerCase()) ||
            (technology.value !== '' && !tags.includes(technology.value));
        if (!card.hidden) count++;
    }
    filters.querySelector('output').textContent = count ? count + ' of ' + projects.length : 'No matches';
    markSection();
}
search.oninput = technology.onchange = filterProjects;
filters.querySelector('button').onclick = () => {
    search.value = technology.value = '';
    filterProjects();
    search.focus();
};
filters.hidden = false;
filterProjects();

const typingTextElement = document.getElementById('typing-text');
const words = ["Software Developer", "Java & C++ Developer", "Problem Solver"];
let wordIndex = 0;
let charIndex = 0;
let isDeleting = false;
let typeDelay = 150;

function typeEffect() {
    if (!motion.matches) return;
    const currentWord = words[wordIndex];

    if (isDeleting) {
        // Remove char
        typingTextElement.textContent = currentWord.substring(0, charIndex - 1);
        charIndex--;
        typeDelay = 60; // Faster deleting
    } else {
        // Add char
        typingTextElement.textContent = currentWord.substring(0, charIndex + 1);
        charIndex++;
        typeDelay = 120; // Normal typing
    }

    // Pause before deleting
    if (!isDeleting && charIndex === currentWord.length) {
        isDeleting = true;
        typeDelay = 1500; // Pause at end of word
    }
    // Switch to next word
    else if (isDeleting && charIndex === 0) {
        isDeleting = false;
        wordIndex = (wordIndex + 1) % words.length;
        typeDelay = 400; // Pause before new word
    }

    setTimeout(typeEffect, typeDelay);
}

motion.addEventListener('change', () => { typingTextElement.textContent = words[0]; });
if (motion.matches) {
    charIndex = words[0].length;
    isDeleting = true;
    setTimeout(typeEffect, 3500);
}

const contactForm = document.getElementById('contact-form');
if (contactForm) {
    contactForm.addEventListener('submit', event => {
        event.preventDefault();
        const { name, email, message } = contactForm.elements;
        const subject = encodeURIComponent('Portfolio Contact from ' + name.value);
        const body = encodeURIComponent('Sender Name: ' + name.value +
            '\nSender Email: ' + email.value + '\n\nMessage:\n' + message.value);
        const url = 'https://mail.google.com/mail/?view=cm&fs=1&to=jitendra25042006@gmail.com&su='
            + subject + '&body=' + body;
        window.open(url, '_blank', 'noopener');

        const button = contactForm.querySelector('button');
        const label = button.innerHTML;
        button.disabled = true;
        button.innerHTML = 'Opening Gmail... <i class="fa-solid fa-check"></i>';
        setTimeout(() => {
            button.innerHTML = label;
            button.disabled = false;
            contactForm.reset();
        }, 3000);
    });
}