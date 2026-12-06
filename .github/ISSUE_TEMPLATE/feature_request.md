name: Feature request
description: A change to the skill, the references or the generator.
title: "[feature] "
labels: ["enhancement", "needs triage"]
body:
  - type: markdown
    attributes:
      value: |
        Before you open this, check `ROADMAP.md` — the plan of what is already
        queued, and `docs/faq.md` for the answer to a question.

        One idea per issue, please. A proposal that changes the skill's rules
        (the security gate, the money rules, the permission model) needs a
        discussion before an implementation.

  - type: textarea
    id: problem
    attributes:
      label: The problem
      description: What is hard or impossible today? Describe the situation, not the solution.
    validations:
      required: true

  - type: textarea
    id: proposal
    attributes:
      label: What you would like to happen
    validations:
      required: true

  - type: textarea
    id: alternatives
    attributes:
      label: What you have tried instead

  - type: textarea
    id: verification
    attributes:
      label: How would we know it worked?
      description: The check that proves the change does what it should.
    validations:
      required: true

  - type: checkboxes
    id: scope
    attributes:
      label: Scope
      options:
        - label: This changes only the skill package, the generator or the documentation
        - label: This changes a rule in the security gate, the money rules or the permission model — it needs a discussion first
          required: true
        - label: This is an item from `ROADMAP.md`
