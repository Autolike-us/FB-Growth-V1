# Changelog

## 1.7.5 — License check
- When the server refuses a key, the studio shows the reason and stops. Before, it asked again and again until the server answered “Too many attempts”.

## 1.7.4 — Clean titles
- Load my posts no longer shows Facebook's “See more” at the end of a title.

## 1.7.3 — One line for each post
- My best posts lists a post with a photo once, not once for the post and once for the photo.
- A post with only a link shows the title of that link. Shared posts that are gone and the “Born on” event are left out of My best posts and Load my posts.

## 1.7.2 — Looks further down
- Load my posts goes on to the end of your profile (up to about a minute), also when many reels come first.
- My best posts reads your 30 newest posts, and shows 0 when a post has no reactions.
- Dates follow your computer's clock.
- Customer finder: more Spanish words, such as “alguien”, “algún” and “dónde consigo”.

## 1.7.1 — Reads real profiles
- Reply helper, My posts and Load my posts work with a profile that has no username or whose name heading is empty.
- The Customer finder also works when your profile cannot be read.
- Comments of reels are read too.
- Dates that Facebook draws as a picture are read. After 5 dates that cannot be read, Aurora stops instead of scrolling on.
- A page on your never touch list gives one line, and Aurora goes on to the next target.
- Load my posts leaves out what friends posted to you, and says how many reels are under “My reels”.
- A cut title no longer ends in a broken character.

## 1.7.0 — Know your groups, answer your customers
First, more careful:
- Home feed: a post whose Like button is not found gets a second look. It is scrolled away and back, and its buttons are searched in another way. Ads stay ads.
- Check Facebook: every button gets a second try before it says “Problem”.
- Share to groups: a post with several photos is one line in “Load my posts”.
- A member who writes “pending approval” in a post is no longer mistaken for a message from Facebook.

New:
- Group notes: for each group, whether selling is allowed, on which days, and a note of your own. Aurora warns you when today is not a selling day and unticks those groups with one click.
- Group results: which of your posts in a group are published, waiting, declined or removed, with reactions and comments. What cannot be read is shown as “—”, never as zero.
- Groups to think about: groups that forbid promotion, are quiet, or do not publish your posts, with the reason. You decide.
- A text for each group: write each one yourself, or edit the suggested ones. Live posting asks you to confirm that you read them all.
- Reply helper: new comments on your own profile or Page, with a suggested answer. You approve, paste and send it.
- Lead list: people who wrote “price”, “info” or your own words, with a CSV.
- Customer finder: people in your own groups who ask for something you offer.
- My posts: your best posts by reactions, comments and shares, with a CSV.
- Never touch: friends, customers and competitors that every task leaves alone.
- What Aurora really did: every real action with date, person or group, text and result, with a CSV.
- Skip posts older than a number of days.

## 1.6.4 — Waits longer for the Like button
- Home feed: Aurora waits up to 6 seconds for a post's buttons before it leaves the post out.

## 1.6.3 — Post by post
- A post that Facebook redraws while Aurora scrolls to it is looked up again. Before, it was crossed off without a word.
- The home feed is worked through in the order of the page, one screen at a time.
- Pages and profiles are read to their end. Before, posts without a direct link could be taken for the same post, and scrolling could get stuck.
- Direct links are also looked up on pages, profiles and groups.
- Spanish: Facebook's second name for the Share button is known. Previews no longer include “See more” or “Ver original”.

## 1.6.2 — No post is left out silently
- Home feed: when Facebook has not drawn a post's buttons yet, Aurora goes back to it and waits, instead of moving on.
- A post that is left out always gets a line with the reason: it is an ad, it has no direct link, or its Like button was not found.

## 1.6.1 — Hidden ads
- Home feed: Aurora moves the mouse over a post's date, without clicking, so Facebook shows where it leads. An ad gives itself away there and is skipped.
- A home feed post that still has no direct link is skipped, because it may be an ad.
- Elsewhere a preview line says so when a post has no direct link.

## 1.6.0 — Safer to go live
- **Approve before going live.** After a preview, untick what you do not want, change a comment if needed, and press "Do these". Only those lines are done.
- **Slow start**, on by default: 10 live actions a day in week 1, then 15, 20 and 25. Group posts and shares keep their own daily limit.
- **Full stop on a warning.** A captcha, a security check or a restriction now ends the task and keeps live tasks off for 24 hours. A plain “try again later” still only pauses it.
- **Start here** guide in English and Spanish, and a notice about the risk to your account before the first live task.
- **Facebook in Spanish** (new): Aurora knows the Spanish button names. Preview first and read the results. Sharing and posting to groups still need English.
- A comment that merely contains words like “captcha” no longer counts as a warning.
- An approved post is checked again: if its link now shows another post, it is skipped.

## 1.5.2 — Ads are named when skipped
- An advert that Facebook redraws while the page scrolls was left out without a word. It is now listed (“Skipped: … is an ad”) and counted, once.

## 1.5.1 — Real dates, no ads
- “Read names and audience” now takes a reel's date from your profile, because Facebook shows none on the reel's own page.
- Adverts in the home feed are skipped (“… is an ad”).
- The home feed follows the task limit only; “Posts per target” no longer stops it early.
- When several group rules match, the rule about promotion is quoted before one about selling a single thing.

## 1.5.0 — See it before it goes live
- Previews and history name the post: “Preview: would comment “Lovely!” on Alice’s post “Spring sale starts today””.
- Daily limits are on by default: 30 actions, and separately 10 group posts or shares. 0 still means no limit. A 0 remembered from before becomes 30 once.
- If Facebook says the account is limited, live tasks stay off for 24 hours, also after Resume. Preview keeps working, and “I checked Facebook” lifts it.
- One more look right before the click: a post that already has your reaction is never pressed, because that button would remove it.
- Groups tab: the promotion rule is quoted, “your post is waiting” is shown, and Aurora warns “You posted in Garden Club 2 days ago” before you start.
- “Read names and audience” opens your reels and posts and shows their caption, date and who can see them. Items that are not public are skipped when sharing to groups, with the reason.
- New “Check Facebook” page: tells you which parts of Facebook Aurora still recognises. It clicks nothing.
- Saved posts: keep a group post with its groups and load it again.
- The message for Facebook in another language now says how to switch it to English.

## 1.4.7 — Rules in Spanish, only your own posts
- Group rules written in Spanish are now read too (“Prohibido hacer publicidad”, “No se permite promocionar…”), as is “aprobado por un administrador”. Before, only English wording was recognised.
- “Load my posts” leaves out posts friends wrote on your timeline, and names each post by its text. If your posts are all reels, it says so.
- The comment preview shows which comment would go on each post.

## 1.4.6 — Facebook's new button names
- Fixed: reacting, commenting and sharing from pages, hashtags and the home feed stopped with “No posts appeared”. Facebook now puts the owner's name in its button labels (“React with Like to NASA…”), which Aurora did not recognise. Buttons under comments are still left alone.
- Several groups in one post now reads each group's rules first and leaves out the groups that ban promotion, like the one-by-one mode.
- “Load my groups” no longer lists groups you only asked to join.
- “Load my posts” points at a post's date link so Facebook fills in its address (Facebook leaves it empty until then).
- Stop and Pause keep their message when a step was still finishing. The debug report now says where Resume was pressed.
- A group without rules now says “No rules found”, and a skipped group quotes the promotion rule when there is one.

## 1.4.5 — Same calm pace for Automatic
- Automatic group posting and sharing now use the same 1–2 minute wait as Assisted (default 2 minutes; minimum 1 minute).
- Automatic mode no longer forces a daily limit. The limit defaults to 0 = no limit; set one only if you want it.

## 1.4.4 — Fewer pauses, cleaner reel list
- Automatic mode no longer pauses after every share when Facebook shows no “Shared” message. If the Share window closed normally, the share counts (with a note). A real error message from Facebook still pauses, and nothing is ever repeated.
- If the group list does not open after clicking “Share to a group”, Aurora clicks it once more.
- “My reels” no longer lists notification entries (“Unread Your reel is ready to view…”). Reels with a generic picture label are named “Reel 1”, “Reel 2”…

## 1.4.3 — Share window group list
- Fixed: Aurora clicked “Share to a group” but then said the group list did not open. Facebook keeps the caption box of the Share window mounted (hidden) underneath the group list, and Aurora took that for the wrong screen. It now looks for a visible search box instead, so it finds the list.
- If the Share window or its group list is already open, Aurora carries on from there. Errors now also say how many windows were open and which options were visible.

## 1.4.2 — Share button with a counter
- Fixed: on reels Facebook labels the Share button with its counter (for example “Share, 22K shares”), which Aurora did not recognise. It does now, and picks the one on screen when the page has several.
- If Facebook's Share window is already open (for example because you opened it yourself), Aurora carries on from there instead of stopping.

## 1.4.1 — Share button on reels
- Fixed: on a reel page Aurora could not find the Share button (it can sit outside the main area of the page). It now looks everywhere on the page, and waits a little longer.
- Fixed: choosing a group in Facebook's “Share to a group” list now clicks the row itself (the innermost button), not its wrapper.
- If a step still cannot find a button, the error now lists the buttons or options it did see, so a debug report shows what is on the page.

## 1.4.0 — Share my reels and posts to groups
- **New: Share to groups** (own menu entry, same page as Post to groups). Choose reels and posts you already published and the groups to send them to. Aurora uses Facebook's own Share → “Share to a group” for each item and group.
- **Choose what to share**: “My reels” and “My posts” are read from your profile and shown as cards you tick, or use “Paste links” for any reel or post link.
- **Assisted (recommended) or Automatic**, an optional caption (or a different caption per group written by Aurora Reply), the order of the shares (spread out, or group by group), the same rules check, admin-approval filter, daily limit and pacing as Post to groups.
- Never shares the same item to the same group twice, remembers what was shared where, and stops on warnings. An uncertain share is never repeated.

## 1.3.1 — Groups: loading, filters, several-groups post, link previews
- **Load my groups** now runs in the background, shows how many it has found, and brings this window back to the front by itself when it is done. If nothing is found, it says what it saw so you can send a report.
- **Several groups in one post**: use Facebook's own “Add groups” (up to 9 groups at a time). Aurora opens the first group's post box, ticks the other groups by name, writes your text once and posts once. Choose how many groups per post.
- **Admin approval and promotion rules**: Aurora learns which groups hold posts for admins or ban promotion (while it reads rules, and when a post goes to the admins). The list shows it, and a filter can hide or show those groups. “Check rules of the chosen groups” reads them without posting.
- **Link previews**: when your post has a link (for example a YouTube video), Aurora waits for Facebook's picture card, nudges it once if it does not appear, and tells you if it still did not show.
- **Better defaults**: 2 minutes between groups in Assisted mode, 5 minutes in Automatic mode. The daily limit now counts groups.

## 1.3.0 — Post to groups
- **New tab "Post to groups"**: write one post, load the groups you belong to, tick all of them or only some (search, "Select all", saved lists), and post to them one at a time.
- **Assisted mode (recommended)**: Aurora opens each group and puts your text in the post box once; you read it and press Post yourself. Close the box to skip a group.
- **Automatic mode**: Aurora presses Post too. It needs you to accept an account-risk notice, waits at least 5 minutes between groups, and allows at most 15 posts a day.
- **Rules check**: Aurora reads each group's rules first and skips groups that ban promotion (you can turn this off).
- **Different wording per group** (optional): Aurora Reply writes a separate version for each group, 1 Reply credit each. You can read and edit every version.
- **Safety**: never posts the same text to the same group twice, stops on captchas, restrictions and warnings, and an uncertain post is never repeated. Preview mode checks the post box and posts nothing.
- Text only for now. Photos and videos are not attached yet.

## 1.2.2 — Move or hide the Aurora button
- **Move it**: drag the floating Aurora button to any corner of the page. Aurora remembers the spot, and the panel opens up or down so it never goes off screen. Double-click the button to put it back.
- **Hide it**: a small × next to the button hides it. Turn it back on with the checkbox "Show the Aurora button on pages" in the toolbar popup. If a task pauses and needs you, the button still appears so you do not miss it.

## 1.2.1 — Your home feed
- **Your home feed** is a new source for reacting, commenting and sharing: Aurora works down your own Facebook home feed. No target needed.

## 1.2.0 — A different comment on each post
- New option under "Comment on posts": **Use a different comment on each post**. Write one comment per line (at least two). Aurora picks one at random for each post and does not repeat a comment until all have been used; the same post always keeps its comment if a step is retried or resumed.
- Everything else about commenting is unchanged: one comment per post, preview first, nothing is sent until you confirm.

## 1.1.1 — Comment confirmation fix
- After posting a comment, Aurora now recognises it even when Facebook hides decoy characters inside the comment text, so it no longer reports "Comment sent but could not confirm it appeared" for a comment that did appear.
- Nothing about sending changed: Aurora still sends at most one comment per post, and it still says "could not confirm" when nothing was actually posted.

## 1.1.0 — New popup and a fresher dashboard
- The toolbar popup is now a small status card: what is running, Pause / Stop, today's count against your daily limit, your license, and **Open dashboard**. It cannot start or resume anything.
- Everything else (new tasks, saved setups, history, debug log) lives in the full dashboard tab, which opens from the popup. It re-uses the tab if it is already open.
- The dashboard has a calmer look in light and dark, a fourth **Today** card and a Help & support link.
- Nothing about how tasks run has changed: previews, confirmations, pacing, receipts and pause-on-problems are exactly as in 1.0.1.

