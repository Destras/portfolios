---
title: Why I built a feature in a UI that was about to disappear
listSummary: How I chose where to build a feature in the middle of a UI migration.
summary: We needed to ship an entire feature as soon as possible, but our UI was about to disappear. Product thought it would happen in a month; the migration team, in at least four. I decided to build in the old UI, even though we would have to migrate everything later. The beta shipped after a month and a half, and the new UI only opened its doors at six months. The cost was a month of migrations with no new features.
metaDescription: How I decided to build a feature in a UI that was about to disappear, the options I compared, how it turned out and what I would do differently today.
publishedAt: 2026-12-22
urlSlug: building-in-the-old-ui
aiTranslated: true
---

## Context

The company was migrating every module to a new monolith, with rewritten code, its own architecture and a different way of working. For a while, two interfaces coexisted: the "old UI", where the customers still lived, and the "new UI", which was still under construction.

In the middle of that migration, we had to build a feature we were missing compared to the competition.

## Problem

We needed the feature as soon as possible, but we didn't know which UI to build it in.

If we chose the old one and users moved before we finished, nobody would be able to use the feature until we migrated it. If we chose the new one and it was delayed, we would have a feature with no users. And the release date of the new UI wasn't up to us.

## The diagnosis

The question was which would come first: the feature, or the new UI with the customers already migrated. As I gathered context, I found there was no shared answer. Product thought it would take a month, and the migration team at least four.

I laid out the options with their pros and cons and posted them in a thread, hoping for more opinions. Without a clear answer, I escalated to my manager, and they trusted my technical judgment. Three days passed between the first analysis and that moment.

## The options

| | Old UI, migrate later | New UI |
|---|---|---|
| **Reaching customers** | As soon as development finished | When another team enabled the UI |
| **Cost** | Build, then migrate | Build once |
| **Technical risk** | Low: familiar repo and tools | High: incomplete platform |
| **What could go wrong** | Customers moving before we finished | The UI being delayed and the feature left without users |

## The decision

I chose the old UI.

I had two incompatible estimates and went with the one from the migration team, who worked on it every day and knew the technical details. The feature we had to build was going to take at least a month and a half. If they were right, it could be available about two and a half months before the new UI.

In exchange, I accepted writing code that would be thrown away and later migrating the entire feature, with its own testing and gradual rollout.

## The solution

The first version included a new entity, integration with our SDK and a simpler way to apply changes.

Then came a migration: 5 screens and 8 modals, with their business logic and requirements, in less than a month.

## The result

The feature's beta shipped after a month and a half. The new UI took six months to open its own beta, and two more to take in all the customers. The feature was available for about four and a half months before the alternative existed.

I have no usage data, so I can say that we got there first, but not how much value it generated. We also didn't make good use of that time to learn: only positive comments reached me, and I never read the feedback Product had received.

## Limits and learnings

**Find the real owner.** Three months in, tools appeared for injecting the new UI into the old one, something that might have changed my decision. I had consulted the people implementing the new UI in our module, but not the UI architects, who owned the migration. I don't know whether they already had those tools planned, because I never asked. Today that would be my first conversation.

**Compare the cost of being wrong.** I focused on which estimate was more credible. Today I would also ask which mistake is more expensive. Being wrong about the old UI cost us work; being wrong about the new one left customers waiting.

**Define how to measure before launching.** Shipping fast is worth more if you can find out what happened afterwards. Today I would agree up front on which usage data to look at and how the feedback will reach me.

**Don't underestimate a migration.** I was surprised by how much work it takes to get one ready for production: understanding every use case and testing that nothing broke.
