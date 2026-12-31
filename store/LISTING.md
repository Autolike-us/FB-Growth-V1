# Chrome Web Store pack: Aurora Studio for Facebook

Build: `npm run package:store`, then `node store/make-assets.cjs`. Test: `npm run test:store`.
The store build differs from the website build: no `debugger` and no `tabs` permission, only the Like reaction, its own name and summary, no .md files.

## Store listing
- **Name** (from the package): Aurora Studio for Facebook
- **Summary** (from the package): Preview, approve, then run your own likes, comments, follows, shares and group posts on Facebook. Live tasks need an Aurora key.
- **Category:** Productivity, "Tools" or "Workflow & planning" if asked. **Language:** English
- **Homepage:** https://getaurorastudios.com/products/facebook/  **Support:** https://getaurorastudios.com/support/

```
Aurora Studio for Facebook helps you run your own Facebook activity from one place: likes, comments, follows, shares and posts to your groups. It works in your own signed-in Facebook tab, at the pace you set.

PREVIEW FIRST
• Every task can start as a preview: Aurora looks for the posts, pages or groups you named and shows you the list. Nothing is sent
• Untick what you do not want, then approve the rest
• A live task shows what it will do and asks you to confirm before it starts
• Pause, resume or stop at any time

WHAT IT DOES WHEN YOU START A TASK
• Likes posts from pages, profiles, groups, hashtags, your home feed or links you paste
• Posts the exact comment text you wrote
• Follows or unfollows the pages and profiles on your own list, sends friend requests and joins groups you name
• Shares your posts and reels to your feed or groups
• Posts to groups you belong to. In Assisted mode Aurora fills in the post and you press Post. In Automatic mode, which you turn on yourself, Aurora presses Post in the groups you chose

HELP WITH YOUR OWN POSTS
• Reply helper: reads the comments on your posts and suggests answers. You copy, paste and send them yourself
• My posts: shows which of your posts got the most reactions, comments and shares
• Group results: shows which group posts are published, waiting, declined or removed
• Customer finder: finds posts with your words in groups you belong to
• Export your lists and history to CSV

LIMITS THAT PROTECT YOU
• A daily limit and a slow start for new users
• A "Never touch" list for people and pages to leave alone
• Aurora stops when Facebook shows a warning, a captcha or a security check. It does not solve or bypass them

PRIVACY
• Tasks, comments, history and results stay in your browser
• Your license key and a random install ID are sent to getaurorastudios.com to check your license
• One optional button writes a different version of a post for each group. Only when you press it, the post text and your Aurora Reply key go to our server and an AI service (Anthropic)
• Aurora never asks for or reads your Facebook password

PRICE
Preview is free and needs no key. Live tasks need an Aurora key from getaurorastudios.com: a 3-day free trial without a card, then a paid subscription. The optional group wording uses Aurora Reply credits, which are separate.

PLEASE READ BEFORE YOU USE IT
Facebook restricts automated activity and its rules may not allow it. Facebook can limit or suspend an account that uses a tool like this, and no setting makes it completely safe. Keep the numbers low, do not send spam, and follow Facebook's rules, each group's rules and the law.

Facebook must be set to English or Spanish. Sharing and group posts need English.

Aurora Studio is an independent product. It is not affiliated with, endorsed by or sponsored by Facebook or Meta. Facebook is a trademark of Meta Platforms, Inc.
```

## Pictures (`store/assets/`)
icon-128, screenshot-1 to screenshot-5 (1280x800), promo-small-440x280, promo-marquee-1400x560

## Privacy
**Single purpose:** Help the user preview, approve and run their own activity on facebook.com (likes, comments, follows, friend requests, group joins, shares and group posts) and review the results of their own posts, from one dashboard.

- **storage:** Saves the user's settings, saved tasks, the current task's progress, activity history and license key in the browser.
- **unlimitedStorage:** The activity history, group lists and post reports are kept only on the user's computer and have no record limit, so they can grow past the default 10 MB. Without it, old history would be lost or saving would fail.
- **alarms:** Waits between the steps of a task the user started (for example 20 seconds between two likes), also when Chrome puts the service worker to sleep.
- **notifications:** Tells the user when their task has finished, or has stopped and needs them, for example because Facebook shows a security check. No advertising.
- **scripting:** Loads the extension's own packaged files into the Facebook tab the user is working in, when that tab was already open before the extension was installed or updated. No outside code is loaded.
- **Host permissions (facebook.com and getaurorastudios.com):** www.facebook.com: reads the posts, groups and buttons on the page for the task the user started, and carries out the actions they confirmed. getaurorastudios.com: checks the license key and, only when the user presses the button for different group wording, sends that post text to get the versions back. No other site is accessed.

**Remote code:** No. All code is inside the package. The extension only receives data (license status and text) from getaurorastudios.com and never runs it as code.

**Data usage, tick:** Authentication information (license key); Website content (reads Facebook pages for the task; optional post text). Leave the rest unticked.
**Certify** all three statements. **Privacy policy:** https://getaurorastudios.com/legal/privacy/

## Distribution
Free of charge (the paid plan is sold on the website; if the form asks about in-app purchases, answer yes), Public, all regions.

## Test instructions
```
Preview needs no key. Use any signed-in Facebook account in English.
1. Click the icon, open the studio.
2. Action "React to posts", Find targets from "Your home feed", keep "Preview only" ticked, press "Start preview". The posts found are listed. Nothing is sent.
Live:
3. Paste this key in the License box, press Activate: KEY
4. In the list, leave one post ticked and press the "Do these for real" button twice. One post is liked.
Video: VIDEO-LINK
```
Reviewer key: upload `aurora-site/hostgator/tools/master-key-ONE-TIME.php` to `public_html/api/`, open `https://getaurorastudios.com/api/master-key-ONE-TIME.php?go=1&note=chrome-reviewer&days=60&products=facebook`. The code is shown once and the script deletes itself.

## Sources
- [Program policies](https://developer.chrome.com/docs/webstore/program-policies/policies)
- [Spam and abuse](https://developer.chrome.com/docs/webstore/program-policies/spam-and-abuse): a message sent for the user needs their OK on the text and the recipients. That is why the listing leads with preview, approve and confirm.
- [Review process](https://developer.chrome.com/docs/webstore/review-process): powerful permissions make the review slower. That is why this build has no `debugger` and no `tabs`.
- [Test instructions](https://developer.chrome.com/docs/webstore/cws-dashboard-test-instructions)
- Similar listings (seen in search results only): [SimplePoster](https://chromewebstore.google.com/detail/simpleposter-auto-publish/filabgecmeglnbijljkhpippijdgkpjc), [Postly](https://chromewebstore.google.com/detail/postly-auto-poster-schedu/kphceeoapdpbnlaopglbihakgmeclhhe), [PilotPoster](https://chromewebstore.google.com/detail/pilotposter-the-original/bpkmcakebfefboblcedniiabpcloaiep). Do not copy claims such as "ban-safe".
