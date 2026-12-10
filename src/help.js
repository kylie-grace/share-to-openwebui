import { privacySections, privacyUpdated } from './privacy.js';
import { projectLinks } from './publication.js';
const $ = id => document.getElementById(id);
$('version').textContent = `Version ${chrome.runtime.getManifest().version}`;
$('privacy-updated').textContent = privacyUpdated;
$('open-settings').onclick = () => chrome.runtime.openOptionsPage();
for (const section of privacySections) {
  const heading = document.createElement('h3'); heading.textContent = section.title; $('privacy-policy').append(heading);
  for (const text of section.paragraphs) { const paragraph = document.createElement('p'); paragraph.textContent = text; $('privacy-policy').append(paragraph); }
}
const links = projectLinks();
if (links) {
  $('source-link').href = links.repository; $('issues-link').href = links.issues; $('releases-link').href = links.releases;
  $('project-links').hidden = false; $('support-note').textContent = 'Read the source, get updates, or report an issue through the project repository.';
}
