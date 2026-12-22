# Cardroom

The public website and admin tools for a single poker card room in Eureka, Montana: its tournament schedule, online registration, and posted results.

## Language

### Venue and people

**Card Room**:
The single poker venue this site serves, located in Eureka, Montana. All times are the Card Room's local (Mountain) time. Its brand name, which Players see on the site and in email, is **93 Poker Room**; in code and docs it's still the Card Room.
_Avoid_: Casino, club, venue, poker room

**Player**:
A person known to the **Card Room** through a **Registration** or a posted result. A Player has no account and never signs in.
_Avoid_: User, customer, member, account

**Admin**:
A **Card Room** staff member who manages **Tournaments** and posts results.
_Avoid_: Manager, operator, staff user

### Tournaments

**Tournament**:
A single poker event with one start time and one **Buy-in**.
_Avoid_: Event, game, session

**Buy-in**:
The price a **Player** pays, in person at the **Card Room**, to enter a **Tournament**.
_Avoid_: Entry fee

**Dealer Appreciation**:
An optional extra amount (often $20) a **Player** can pay along with the **Buy-in**, and sometimes with a **Rebuy**, in exchange for extra chips. Each **Tournament** sets whether it's offered, its price and chips, and whether it's also offered with Rebuys. It goes to the dealers, not the **Prize Pool**.
_Avoid_: Dealer add-on, tip, toke

**Rebuy**:
An additional purchase of a fixed amount of chips at a fixed price by a **Player** who is already in a **Tournament**, allowed only during that Tournament's **Rebuy Period**. Its chip amount is set separately from the starting chips, which may differ from it (for example, because the **Buy-in** includes **Dealer Appreciation** chips).
_Avoid_: Re-entry, top-up

**Rebuy Period**:
The opening stretch of a **Tournament** during which **Rebuys** are allowed.
_Avoid_: Rebuy window

**Add-on**:
An optional, one-time purchase of a fixed amount of extra chips at a fixed price, offered to every **Player** still in a **Tournament**, usually when the **Rebuy Period** ends.
_Avoid_: Top-up, rebuy

**Draft**:
A **Tournament** an **Admin** is still preparing. The public can't see it and it accepts no **Registrations**.
_Avoid_: Unpublished, hidden

**Published**:
A **Tournament** shown on the public schedule. Its online **Registration** is open until its **Registration Deadline**.
_Avoid_: Live, active, open

**Cancelled Tournament**:
A **Published** **Tournament** that will not be played. Its **Registrations** are void.
_Avoid_: Deleted, called off

**Flyer**:
The printable page for a **Published** **Tournament**, with its details and a QR code to its register page, that an **Admin** posts around town.
_Avoid_: Poster, handout, QR page

### Results

**Entry**:
A **Player**'s actual participation in a played **Tournament**: how many times they bought in, whether they took the **Add-on**, whether they paid **Dealer Appreciation** with the **Buy-in** and with how many of their **Rebuys**, and their finishing place and **Payout** if they cashed. A **Registration** that never shows up has no Entry, and a walk-in has an Entry without a Registration.
_Avoid_: Participant, seat, registration

**Result**:
The posted outcome of a played **Tournament**: its **Prize Pool** and the finishing place and **Payout** of each **Entry** that cashed.
_Avoid_: Standings, final table

**Leaderboard**:
The public ranking of **Players** by their total **Payouts**, across all time or for one calendar year, counting only **Tournaments** marked to count toward it.
_Avoid_: Standings, rankings, player of the year

**Chop**:
An agreement among the **Players** left in a **Tournament** to stop playing and split the remaining prize money. Players who chop share a tied finishing place (shown as "T-1st") when they take equal **Payouts**. Players who chop a **Weekly Tournament** share a place on its **Weekly Result** and split the **Points** for the places they cover: two Players who share 1st cover 1st and 2nd, and the next place is 3rd.
_Avoid_: Deal, split, settlement

**Payout**:
The amount a **Player** won for their finishing place in a **Tournament**.
_Avoid_: Prize, winnings, cash

**Prize Pool**:
The total amount paid out across all **Payouts** of a **Tournament**.
_Avoid_: Pot, purse

**Seat Limit**:
The maximum number of confirmed **Registrations** a **Tournament** accepts.
_Avoid_: Cap, capacity, max entries

### Registration

**Registration**:
A **Player**'s request for a spot in a specific **Tournament**. It is either confirmed (holds a seat) or on the **Waitlist**, and it involves no payment.
_Avoid_: Signup, booking, ticket

**Waitlist**:
The ordered line of **Registrations** made after a **Tournament** reached its **Seat Limit**. When a confirmed Registration is cancelled, the first Registration on the Waitlist moves up to confirmed.
_Avoid_: Queue, standby, alternate list

**Registration Deadline**:
The moment, set per **Tournament** by an **Admin**, after which online **Registration** closes.
_Avoid_: Cutoff, close time

### Weekly play

**Weekly Tournament**:
A recurring poker event held on the same day of the week at the same time, such as "Sunday at noon". It has no online **Registration**, no tracked **Buy-in** and no **Prize Pool**, and it is not a **Tournament**.
_Avoid_: Weekly game, league night, recurring tournament

**Retired**:
A **Weekly Tournament** that is no longer held. It is gone from the public page and takes no new **Weekly Results**, but its past Weekly Results still count in their **Series**.
_Avoid_: Deleted, inactive, archived

**Weekly Result**:
The posted outcome of one **Weekly Tournament** on one date: every **Player** who played, and the finishing place of each who cashed. Each Weekly Result belongs to the **Series** that was current when it was first posted.
_Avoid_: Weekly entry, session, game night

**Series**:
A run of **Weekly Results** whose **Points** add up to one **Series Leaderboard**. Only one Series is current at a time. An **Admin** ends it when they choose, and the next Weekly Result posted starts a new one.
_Avoid_: Season, league

**Final**:
A **Series** an **Admin** has ended. No new **Weekly Results** join it, though its existing ones can still be corrected. The Admin can reopen it until the next Weekly Result posted starts a new Series.
_Avoid_: Closed, completed, past, archived

**Points**:
What a **Player** earns for playing in a **Weekly Tournament**: 10, 7, 5, 3 and 2 for 1st to 5th, and 1 for 6th or lower or no place. A top-5 place gets no participation Point on top. Players in a **Chop** each get the average of the Points for the places they cover, rounded up.
_Avoid_: Score, credits

**Series Leaderboard**:
The public ranking of **Players** in one **Series** by their total **Points**. It is separate from the payout **Leaderboard**.
_Avoid_: Standings, points table, weekly leaderboard

### Log

**Log entry**:
A record of something an **Admin**, a **Player** or the system did, such as cancelling a **Tournament**, registering online or a failed email. It names who did it, how serious it was (info, warning or error) and the Tournament or Player it was about. Log entries are kept 90 days.
_Avoid_: Audit record, event, history
