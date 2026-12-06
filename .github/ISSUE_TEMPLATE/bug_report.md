name: Bug report
description: Something in the skill, the generator or the showcase does not do what it says it does.
title: "[bug] "
labels: ["bug", "needs triage"]
body:
  - type: markdown
    attributes:
      value: |
        Thanks for taking the time. The most useful bug reports here include the
        **exact command** and its **complete output** — not a description of them.

        If this is a security issue, do not open a public issue. Read
        `SECURITY.md` instead.

  - type: textarea
    id: what-happened
    attributes:
      label: What happened
      description: What you observed, including the error text.
    validations:
      required: true

  - type: textarea
    id: expected
    attributes:
      label: What you expected instead
    validations:
      required: true

  - type: textarea
    id: command
    attributes:
      label: The command you ran
      description: Copy it exactly as you ran it, not retyped.
      render: shell
    validations:
      required: true

  - type: textarea
    id: output
    attributes:
      label: The complete output
      description: Everything from the first line of output, including the lines that look irrelevant.
      render: shell
    validations:
      required: true

  - type: input
    id: versions
    attributes:
      label: Versions
      description: The skill package version, the Node version, and the stack.
      placeholder: "shopwright 2.0.0 · Node v26.14.0 · Next.js 16 · PostgreSQL 19"
    validations:
      required: true

  - type: textarea
    id: brief
    attributes:
      label: The project brief, if the problem happened during a build
      description: The contents of `docs/project-brief.md` from the generated project.
      render: markdown

  - type: checkboxes
    id: checks
    attributes:
      label: Before you submit
      options:
        - label: I ran `node shopwright/scripts/validate-skill.mjs` and pasted the result
          required: true
        - label: I searched the existing issues and this is not a duplicate
          required: true
        - label: I did not include any credential, token, private key or personal data
          required: true
