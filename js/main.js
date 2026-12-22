// melissabrennan.dev - portfolio renderer
// Field reference: https://docs.mythicalcuddl.es/docs/guides/portfolio-projects

document.addEventListener('DOMContentLoaded', async () => {
    try {
        renderSocialLinks();
        renderRecent();
        renderPortfolio();
        setUpToolbar();
        scrollToHash();
        await renderGithubProjects();
        refreshToolbar();
    } catch (error) {
        console.error('Failed to render portfolio content.', error);
        showJsWarning();
    }
});

async function renderGithubProjects() {
    const contentRoot = document.querySelector('[data-portfolio]');
    const config = typeof portfolioData !== 'undefined' ? portfolioData.github : null;
    if (!contentRoot || !config || !config.username) return;

    const categoryNode = cloneTemplate('category-template');
    const heading = categoryNode.querySelector('.sectionHeading');
    const tileContainer = categoryNode.querySelector('.tileContainer');
    heading.textContent = config.categoryTitle;

    const introduction = document.createElement('p');
    introduction.classList.add('categoryIntroduction');
    introduction.textContent = config.description;
    heading.after(introduction);

    const status = document.createElement('p');
    status.classList.add('githubStatus');
    status.textContent = 'Loading public projects from GitHub…';
    tileContainer.appendChild(status);
    categoryNode.id = uniqueId(config.categoryTitle);
    contentRoot.appendChild(categoryNode);
    addCategoryLink(categoryNode, config.categoryTitle);

    try {
        const response = await fetch(`https://api.github.com/users/${encodeURIComponent(config.username)}/repos?per_page=100&sort=pushed`, {
            headers: { Accept: 'application/vnd.github+json' }
        });
        if (!response.ok) throw new Error(`GitHub returned ${response.status}`);

        const repositories = await response.json();
        const featuredUrls = getFeaturedGithubUrls();
        const excludedRepositories = new Set(
            (config.excludedRepositories || []).map((name) => name.toLowerCase())
        );
        const projects = repositories
            .filter((repository) => !repository.archived
                && !featuredUrls.has(normalizeUrl(repository.html_url))
                && !excludedRepositories.has(repository.name.toLowerCase()))
            .map(githubRepositoryToProject);

        status.remove();
        if (projects.length === 0) {
            tileContainer.appendChild(buildGithubFallback(config.username, 'All of my public projects are already featured above.'));
            return;
        }

        projects.forEach((project) => tileContainer.appendChild(buildTile(project)));
    } catch (error) {
        console.warn('Could not load GitHub projects.', error);
        status.replaceWith(buildGithubFallback(config.username, 'GitHub projects could not be loaded right now.'));
    }
}

function githubRepositoryToProject(repository) {
    const links = [{ type: 'link', text: 'Source Code', url: repository.html_url, icon: 'fab fa-github' }];
    if (repository.homepage) {
        links.push({ type: 'link', text: 'Project Website', url: repository.homepage, icon: 'fas fa-external-link-alt' });
    }

    return {
        title: repository.name,
        url: repository.html_url,
        colorClass: 'tile-tone-09',
        languages: [repository.fork ? 'Fork & Collaboration' : null, repository.language, ...(repository.topics || []).slice(0, 3)].filter(Boolean),
        date: repository.pushed_at,
        description: [repository.description || (repository.fork
            ? 'A fork I am developing with improvements and planned add-ons for the original project.'
            : 'Public source code and project files available on GitHub.')],
        links
    };
}

function getFeaturedGithubUrls() {
    const urls = new Set();
    portfolioData.categories.forEach((category) => {
        category.projects.forEach((project) => {
            if (project.url && project.url.includes('github.com/')) urls.add(normalizeUrl(project.url));
        });
    });
    return urls;
}

function normalizeUrl(url) {
    return url.toLowerCase().replace(/\/$/, '');
}

function buildGithubFallback(username, message) {
    const fallback = document.createElement('section');
    fallback.classList.add('githubFallback', 'fullRow');
    const text = document.createElement('p');
    text.textContent = message;
    const link = document.createElement('a');
    link.classList.add('tileLinkButton');
    link.href = `https://github.com/${encodeURIComponent(username)}?tab=repositories`;
    link.target = '_BLANK';
    link.innerHTML = '<i class="fab fa-github tileLinkIcon"></i><span>Browse all repositories on GitHub</span>';
    fallback.append(text, link);
    return fallback;
}

function showJsWarning() {
    const warning = document.querySelector('[data-js-warning]');
    if (warning) warning.hidden = false;
}

function renderSocialLinks() {
    const socialContainer = document.querySelector('[data-social-container]');
    if (!socialContainer || typeof portfolioData === 'undefined' || !portfolioData.socialLinks) return;

    portfolioData.socialLinks.forEach((link) => {
        const anchor = document.createElement('a');
        anchor.classList.add('pill');
        if (link.colorClass) {
            anchor.classList.add(link.colorClass);
        }
        anchor.target = '_BLANK';
        anchor.rel = 'noopener';
        anchor.href = link && link.url ? link.url : '#';
        anchor.innerHTML = `<i class="${link.icon}"></i> ${link.label}`;
        socialContainer.appendChild(anchor);
    });
}

function renderPortfolio() {
    const contentRoot = document.querySelector('[data-portfolio]');
    if (!contentRoot || typeof portfolioData === 'undefined' || !portfolioData.categories) return;

    portfolioData.categories.forEach((category) => {
        const categoryNode = cloneTemplate('category-template');
        const heading = categoryNode.querySelector('.sectionHeading');
        const tileContainer = categoryNode.querySelector('.tileContainer');

        if (!heading || !tileContainer) {
            return;
        }

        heading.textContent = category.title;
        categoryNode.id = uniqueId(category.title);
        addCategoryLink(categoryNode, category.title);

        category.projects.forEach((project) => {
            const tile = buildTile(project);
            tile.id = uniqueId(project.title);
            tileContainer.appendChild(tile);
        });

        contentRoot.appendChild(categoryNode);
    });
}

function buildTile(project) {
    const tile = cloneTemplate('tile-template');
    const button = tile.querySelector('.tileButton');
    const title = tile.querySelector('.tileTitle');
    const media = tile.querySelector('.tileMedia');
    const languageList = tile.querySelector('.tileLanguages');
    const time = tile.querySelector('time');
    const headerNote = tile.querySelector('.tileHeaderNote');
    const contentContainer = tile.querySelector('.tileContent');
    const linkList = tile.querySelector('.tileLinks');
    const images = getImages(project);
    const languages = project.languages || [];

    if (project.fullRow) {
        tile.classList.add('fullRow');
    }

    // A full-row tile with nothing but text introduces its category.
    if (project.fullRow && !project.url && !languages.length && !project.date && !images.length) {
        tile.classList.add('isNote');
    }

    if (project.colorClass) {
        tile.classList.add(project.colorClass);
    }

    title.textContent = project.title;

    if (project.url) {
        button.href = project.url;
        button.target = '_BLANK';
        button.rel = 'noopener';
    }

    images.forEach((block) => {
        const anchor = document.createElement('a');
        anchor.href = block.src;
        anchor.target = '_blank';
        anchor.rel = 'noopener';
        anchor.appendChild(buildImage(block, project.title));
        media.appendChild(anchor);
    });

    if (images.length) {
        tile.classList.add('hasMedia');
    } else {
        media.remove();
    }

    tile.dataset.languages = JSON.stringify(languages);
    if (languages.length) {
        languages.forEach((language) => {
            const item = document.createElement('li');
            item.textContent = language;
            languageList.appendChild(item);
        });
    } else {
        languageList.remove();
    }

    if (project.date) {
        time.textContent = formatDate(project.date);
        time.dateTime = project.date;
    } else {
        time.remove();
    }

    if (project.headerNote) {
        headerNote.innerHTML = project.headerNote;
    } else {
        headerNote.remove();
    }

    if (project.description) {
        project.description.forEach((text) => {
            const paragraph = document.createElement('p');
            paragraph.innerHTML = text;
            contentContainer.appendChild(paragraph);
        });
    }

    if (!project.links || project.links.length === 0) {
        linkList.remove();
    } else {
        project.links.forEach((item) => {
            const li = document.createElement('li');
            switch (item.type) {
                case 'link': {
                    const anchor = document.createElement('a');
                    anchor.target = '_BLANK';
                    anchor.rel = 'noopener';
                    anchor.href = item && item.url ? item.url : '#';
                    anchor.classList.add('tileLinkButton');

                    const icon = document.createElement('i');
                    icon.className = `${item && item.icon ? item.icon : 'fas fa-link'} tileLinkIcon`;
                    anchor.appendChild(icon);

                    const text = document.createElement('span');
                    text.textContent = item && item.text ? item.text : '';
                    anchor.appendChild(text);

                    if (item.note) {
                        const note = document.createElement('small');
                        note.classList.add('tileLinkNote');
                        note.textContent = item.note;
                        anchor.appendChild(note);
                    }
                    li.appendChild(anchor);
                    break;
                }
                case 'badge': {
                    const badgeImage = document.createElement('img');
                    badgeImage.alt = item && item.alt ? item.alt : item && item.text ? item.text : '';
                    badgeImage.src = item.src;
                    if (item.url) {
                        const anchor = document.createElement('a');
                        anchor.target = '_BLANK';
                        anchor.href = item.url;
                        anchor.appendChild(badgeImage);
                        li.appendChild(anchor);
                    } else {
                        li.appendChild(badgeImage);
                    }
                    break;
                }
                default: {
                    const chip = document.createElement('span');
                    chip.classList.add('tileLinkButton', 'is-static');
                    chip.textContent = item && item.text ? item.text : '';
                    li.appendChild(chip);
                }
            }
            linkList.appendChild(li);
        });
    }

    return tile;
}

function cloneTemplate(templateId) {
    const template = document.getElementById(templateId);
    return template.content.firstElementChild.cloneNode(true);
}

// Reads the date parts directly so the day never shifts with the visitor's time zone.
// A day of 00 means only the month is known; anything unrecognised is shown as written.
function formatDate(rawDate) {
    const match = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(rawDate);
    if (!match) return rawDate;

    const [year, month, day] = match.slice(1).map(Number);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    if (month < 1 || month > 12) return rawDate;
    return `${day ? `${day} ` : ''}${months[month - 1]} ${year}`;
}

function getImages(project) {
    return (project.content || []).filter((block) => block.type === 'image');
}

function buildImage(block, fallbackAlt) {
    const image = document.createElement('img');
    image.src = block.src;
    image.alt = block.alt || fallbackAlt;
    image.loading = 'lazy';
    return image;
}

const usedIds = new Set(['main', 'contact']);

function uniqueId(text) {
    const base = String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
    let id = base;
    for (let n = 2; usedIds.has(id); n += 1) id = `${base}-${n}`;
    usedIds.add(id);
    return id;
}

// Home page: the three newest dated projects that have an image.
function renderRecent() {
    const section = document.querySelector('[data-recent]');
    if (!section || typeof portfolioData === 'undefined') return;

    // Work through every project in page order so the ids match those on projects.html.
    const entries = [];
    portfolioData.categories.forEach((category) => {
        uniqueId(category.title);
        category.projects.forEach((project) => {
            entries.push({ project, id: uniqueId(project.title) });
        });
    });

    const time = (entry) => Date.parse(entry.project.date.replace(/\//g, '-').replace(/-00$/, '-01')) || 0;
    const recent = entries
        .filter(({ project }) => project.date && getImages(project).length)
        .sort((a, b) => time(b) - time(a))
        .slice(0, 3);
    if (!recent.length) return;

    recent.forEach(({ project, id }) => {
        const card = document.createElement('a');
        card.className = 'recentCard';
        card.href = `projects.html#${id}`;
        const title = document.createElement('h3');
        title.textContent = project.title;
        const meta = document.createElement('p');
        meta.textContent = formatDate(project.date);
        card.append(buildImage(getImages(project)[0], project.title), title, meta);
        section.querySelector('.recentGrid').appendChild(card);
    });
    section.hidden = false;
}

function addCategoryLink(categoryNode, title) {
    const nav = document.querySelector('.categoryNav');
    if (!nav) return;
    const link = document.createElement('a');
    link.href = `#${categoryNode.id}`;
    link.textContent = title;
    nav.appendChild(link);
}

function setUpToolbar() {
    const toolbar = document.querySelector('[data-toolbar]');
    if (!toolbar) return;
    toolbar.querySelector('[data-language-filter]').addEventListener('change', applyFilter);
    toolbar.hidden = false;
    refreshToolbar();
}

// Rebuilds the language list from whatever tiles are on the page, including GitHub ones.
function refreshToolbar() {
    const select = document.querySelector('[data-language-filter]');
    if (!select) return;

    const names = new Set();
    document.querySelectorAll('.tile').forEach((tile) => {
        JSON.parse(tile.dataset.languages).forEach((name) => names.add(name));
    });

    const chosen = select.value;
    select.length = 1;
    [...names].sort((a, b) => a.localeCompare(b)).forEach((name) => select.add(new Option(name, name)));
    select.value = chosen;
    applyFilter();
}

function applyFilter() {
    const select = document.querySelector('[data-language-filter]');
    const chosen = select.value;
    let shown = 0;

    document.querySelectorAll('.category').forEach((category) => {
        let matches = 0;
        category.querySelectorAll('.tile').forEach((tile) => {
            tile.hidden = Boolean(chosen) && !JSON.parse(tile.dataset.languages).includes(chosen);
            if (!tile.hidden) matches += 1;
        });
        category.querySelectorAll('.githubFallback, .categoryIntroduction').forEach((node) => {
            node.hidden = Boolean(chosen) && !matches;
        });
        category.hidden = Boolean(chosen) && !matches;
        const link = document.querySelector(`.categoryNav a[href="#${category.id}"]`);
        if (link) link.hidden = category.hidden;
        shown += matches;
        fillRows(category);
    });

    document.querySelector('[data-filter-status]').textContent = chosen ? `${shown} projects built with ${chosen}` : '';
}

// Stretches a tile that would otherwise sit alone in a two-column row.
function fillRows(category) {
    let alone = null;
    category.querySelectorAll('.tile:not([hidden])').forEach((tile) => {
        tile.classList.remove('isWide');
        if (tile.matches('.fullRow, .hasMedia')) {
            if (alone) alone.classList.add('isWide');
            alone = null;
        } else {
            alone = alone ? null : tile;
        }
    });
    if (alone) alone.classList.add('isWide');
}

// Tiles are created by script, so the browser cannot jump to them on its own.
function scrollToHash() {
    const target = window.location.hash && document.getElementById(window.location.hash.slice(1));
    if (target) target.scrollIntoView();
}
