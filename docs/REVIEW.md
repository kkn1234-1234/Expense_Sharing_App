# Project review guide

## Design assumptions

A student juggling cash and bank payments needs to see whether this month's spending leaves room for upcoming bills. A freelancer needs a month of categorized expenses for bookkeeping. These are proposed personas for validation.

| Stage | Concern | Feature to demonstrate |
| --- | --- | --- |
| Record | Forgetting small purchases | Quick expense entry and account selection |
| Check | Confusing current balance with spendable money | Seven-day bill estimate and overdue labels |
| Plan | Overshooting a category | Monthly progress and exact overrun |
| Reconcile | Recording the same recurring bill twice | Version-checked payment and calendar rollover |
| Share | Exposing unrelated transactions | Account and category filters before CSV export |

## Survey and prototype

The supplied LinkedIn article materials for “Who Owes What After Dinner?” report 28 responses, including 20 respondents who most often shared with friends. The materials describe a preference for manual methods and concern about complexity. These are article-reported results. Raw survey responses have not been independently reviewed. The prototype in the article used Aftertab branding. TabMates is the implementation.

## Shared expense demonstration

Create Friday dinner as Maya, with Ravi, Asha and Jo. Maya pays ₹1,200 for all four. Ravi pays ₹300 for the ride and Jo walks home. Uncheck Jo on the second bill. Expand the individual shares. Maya, Ravi and Asha each have ₹400 of costs. Jo has ₹300. Ravi owes Maya ₹200 after the offset. Asha owes Maya ₹300 and Ravi ₹100. Jo owes Maya ₹300. Record Jo’s payment and review the history. Invite another participant and demonstrate a partial repayment confirmation from a second login.

## Demo walkthrough

Register a personal login and show the empty dashboard. Add a ₹1,000 account, set a ₹100 dining limit and schedule a ₹120 recurring meal. Show the calendar draft, mark the bill paid and verify the ₹880 balance and ₹20 overrun. Correct the expense to ₹90 and verify ₹10 remains. Export the month, add a savings goal, sign out and sign back in. Open the spending calendar and inspect the meal. Split a bill with different portions, then try a purchase in Plan to payday and explain why balances stay unchanged. Finish with the API isolation and duplicate payment tests.

## Submission evidence

The supplied publishing kit includes the earlier prototype video and survey charts. Use the updated walkthrough for the working application. Keep real team contributions, the published article link and any approved deployment or YouTube URLs with the submission.
