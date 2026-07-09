const SECTIONS = [
  {
    title: 'Information We Collect',
    body: [
      'When a coach or director creates a profile, we may collect their name, team name, age group, division, region, city, phone number, email address, preferred contact methods, profile color, and a verification link such as a USSSA page, GameChanger page, Facebook page, or team website.',
      'When approved members create posts, we store the details they submit for games, fall ball openings, tryouts, tournaments, and related scheduling information.',
    ],
  },
  {
    title: 'How We Use Information',
    body: [
      'We use submitted information to review profiles, verify that coaches or directors are who they say they are, publish approved profiles and posts inside the board, and help approved members connect with one another for baseball-related scheduling and roster needs.',
      'We may also use information to moderate the platform, investigate misuse, and protect the safety and integrity of the board.',
    ],
  },
  {
    title: 'Verification Links',
    body: [
      'Each person requesting access must submit a real team-related verification link. We use that link to review and approve profiles before contact details or member-only features are made available.',
      'Submitting a verification link does not guarantee approval. Profiles may be denied, removed, or banned if the information appears false, misleading, or inconsistent with the intended purpose of the board.',
    ],
  },
  {
    title: 'Who Can See Contact Information',
    body: [
      'Phone numbers, email addresses, and contact actions are not shown to the public.',
      'Contact information is only made available to approved coaches and approved directors inside approved Fall Ball post views. The directory and other feeds do not expose direct contact information.',
    ],
  },
  {
    title: 'How Information Is Shared',
    body: [
      'We do not sell personal information.',
      'We share profile and post information only as needed to operate the board, to allow approved members to find and contact one another, to work with service providers that help us run the website, or when disclosure is required to enforce our rules or comply with law.',
    ],
  },
  {
    title: 'Data Retention',
    body: [
      'We keep information for as long as it is reasonably needed to operate the board, review approvals, maintain post history, resolve disputes, prevent abuse, or meet legal or operational requirements.',
      'We may remove, archive, or anonymize information when it is no longer needed for those purposes.',
    ],
  },
  {
    title: 'Security',
    body: [
      'We use reasonable administrative and technical steps to protect the information submitted through the board. No method of storage or transmission is completely secure, so we cannot guarantee absolute security.',
    ],
  },
  {
    title: 'Children',
    body: [
      'This website is intended for adult coaches, directors, and administrators. It is not intended for children to create accounts or submit personal information directly.',
    ],
  },
  {
    title: 'Your Choices',
    body: [
      'You may request that we review, update, or delete profile information, subject to our need to keep certain records for safety, moderation, or legal reasons.',
      'Privacy and account requests should be directed to the site operator or administrator using the contact information provided on the live website.',
    ],
  },
  {
    title: 'Policy Updates',
    body: [
      'We may update this Privacy Policy from time to time. When we do, we will update the effective date on this page. Continued use of the board after changes are posted means the updated policy will apply going forward.',
    ],
  },
]

export default function PrivacyPolicy() {
  return (
    <div className="page-shell max-w-4xl">
      <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--color-primary)]">Legal</p>
      <h1 className="mt-1 text-3xl font-extrabold text-[var(--color-fg)] sm:text-4xl">Privacy Policy</h1>
      <p className="mt-2 text-sm font-semibold text-gray-500">Effective date: July 9, 2026</p>
      <div className="panel mt-8 rounded-[22px] p-6 sm:p-8">
        <p className="text-sm leading-7 text-gray-600">
          Nebraska Baseball Coaches Board is designed to help approved coaches and directors connect with one another
          for games, fall ball openings, tryouts, tournaments, and baseball-related communication. This Privacy Policy explains what
          information we collect, how we use it, and how contact information is protected inside the platform.
        </p>

        <div className="mt-8 space-y-8">
          {SECTIONS.map((section) => (
            <section key={section.title}>
              <h2 className="text-xl font-semibold text-[var(--color-fg)]">{section.title}</h2>
              <div className="mt-3 space-y-3">
                {section.body.map((paragraph) => (
                  <p key={paragraph} className="text-sm leading-7 text-gray-600">
                    {paragraph}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
