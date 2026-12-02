import React from 'react';
import about from '../content/about.json';
import identity from '../content/identity.json';

export default function AboutPage() {
  const { person, contact, project } = identity;

  return (
    <div className="container page-stack">
      <article className="guide-article">
        <header className="guide-header">
          <h1>{`About ${project.name}`}</h1>
          <p className="hero-lead">{about.summary}</p>
        </header>

        <section className="guide-section">
          <h2>Why this API exists</h2>
          <p>{about.problem}</p>
          <p>{about.whyBuilt}</p>
        </section>

        <section className="guide-section">
          <h2>Who it is for</h2>
          <ul>
            {about.audiences.map((audience) => (
              <li key={audience}>{audience}</li>
            ))}
          </ul>
        </section>

        <section className="guide-section">
          <h2>How the data is made</h2>
          <p>{about.howMade}</p>
          <p>
            {'Source: '}
            {project.sourceUrl ? (
              <a href={project.sourceUrl} target="_blank" rel="noopener noreferrer">
                {project.sourceName}
              </a>
            ) : (
              project.sourceName
            )}
            {project.sourceLicense ? ` — ${project.sourceLicense}` : ''}
          </p>
        </section>

        {Array.isArray(project.notProvided) && project.notProvided.length > 0 ? (
          <section className="guide-section">
            <h2>What it does not cover</h2>
            <ul>
              {project.notProvided.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="guide-section">
          <h2>Who built it</h2>
          <p>
            Built and maintained by{' '}
            <a href={person.url} target="_blank" rel="noopener noreferrer">
              {person.name}
            </a>
            . The source code is public on{' '}
            <a href={project.repo} target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
            .
          </p>
        </section>

        <section className="guide-section">
          <h2 id="contact">Contact and feedback</h2>
          <p>
            Email is the best way to reach me. Pick the topic that fits; the email opens with the details I need to
            help.
          </p>
          {contact.categories.map((cat) => {
            const subject = encodeURIComponent(`[${project.slug}] ${cat.label}`);
            const body = encodeURIComponent(cat.fields.map((f) => `${f}:\n\n`).join(''));
            return (
              <div key={cat.id}>
                <h3>{cat.label}</h3>
                <p>{cat.when}</p>
                <p>{`Include: ${cat.fields.join('; ')}`}</p>
                <p>
                  <a href={`mailto:${contact.primaryEmail}?subject=${subject}&body=${body}`}>
                    {`Email about this (${contact.primaryEmail})`}
                  </a>
                </p>
              </div>
            );
          })}
          <p>
            If that address does not reach you, write to{' '}
            <a href={`mailto:${contact.secondaryEmail}`}>{contact.secondaryEmail}</a>.
          </p>
          <p>
            Prefer a public bug report? Open an issue on{' '}
            <a href={`${project.repo}/issues`} target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
            .
          </p>
        </section>

        <p>{`Last updated: ${about.updated}`}</p>
      </article>
    </div>
  );
}
