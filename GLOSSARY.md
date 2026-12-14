# Cardroom

The public website and admin tools for a single poker card room in Eureka, Montana: its tournament schedule, online registration, and posted results.

## Language

### Venue and people

**Card Room**:
The single poker venue this site serves, located in Eureka, Montana. All times are the Card Room's local (Mountain) time.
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
An optional extra amount (often $20) a **Player** can pay along with the **Buy-in**, and sometimes with a **Rebuy**, in exchange for extra chips. It goes to the dealers, not the **Prize Pool**.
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

### Results

**Entry**:
A **Player**'s actual participation in a played **Tournament**: how many times they bought in, whether they took the **Add-on**, and their finishing place and **Payout** if they cashed. A **Registration** that never shows up has no Entry, and a walk-in has an Entry without a Registration.
_Avoid_: Participant, seat, registration

**Result**:
The posted outcome of a played **Tournament**: its **Prize Pool** and the finishing place and **Payout** of each **Entry** that cashed.
_Avoid_: Standings, final table

**Leaderboard**:
The public ranking of **Players** by their total **Payouts**, across all time or for one calendar year, counting only **Tournaments** marked to count toward it.
_Avoid_: Standings, rankings, player of the year

**Chop**:
An agreement among the **Players** left in a **Tournament** to stop playing and split the remaining prize money. Players who chop share a tied finishing place (shown as "T-1st") when they take equal **Payouts**.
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
