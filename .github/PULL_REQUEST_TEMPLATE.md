<!--
Rating: the same steps for people and AI, in this order. They follow the idea of ISO 31000: identify, analyse, evaluate.

1. Pick the lines: bug fix = Bug risk + Change risk, new feature = Feature value + Change risk, anything else = Change risk.
   Delete the other lines.
2. Name the worst realistic case and who is affected. Look at the callers of the changed code, not only at the diff.
3. Take each number from the scale below. If you are between two numbers, take the higher one.
4. Replace the question marks and give the reason in one sentence.
   Order: likelihood x impact, or reach x benefit. Example for step 4:
      Change risk: 2 x 4, a wrong charge plan is possible, but only with several charge points
Do not write the table, the score or these labels yourself. A workflow adds them and updates them after each edit.

   Impact, worst realistic case
1  only visible: display, texts, logs
2  small disturbance, recovers by itself
3  a function is wrong or missing until somebody intervenes
4  an important function is wrong: set-points, charging, planning
5  control stops, or devices, grid, access or data are at risk

   Likelihood of the bug             Likelihood that this change causes harm
1  only in theory                    almost impossible: one path, tested
2  rare installation or situation    unlikely: few callers, tested
3  sometimes                         possible: shared code or gaps in tests
4  often                             likely: many callers, or a needed device test is missing
5  practically always                almost certain

   Reach of a feature                Benefit of a feature
1  single installations              nicer, but no new use
2  one device or special case        saves a few steps
3  a common type of installation     solves a regular problem
4  many installations                clearly saves time or money, or avoids faults
5  nearly all installations          makes something important possible for the first time

Score: 1-4 low, 5-9 medium, 10-16 high, 17-25 very high. Impact 5 is always at least high.
-->

Bug risk: ? x ?, reason
Feature value: ? x ?, reason
Change risk: ? x ?, reason

### Problem

<!-- What goes wrong or is missing, for whom? One concrete example with numbers. -->

### Change

<!-- What is different now? Name the existing code you followed, or why you did not. -->

### Review

- Affected:
- Not affected:
- Please check: <!-- the one question a reviewer should answer -->

### How it was checked

- Test: <!-- name; does it fail without the change? -->
- Not checked: <!-- e.g. real device -->
- Rules: <!-- AI only: link the AGENTS.md and skills really used, at their exact commit -->
- Deviations: <!-- rule not followed and why, or "none" -->
