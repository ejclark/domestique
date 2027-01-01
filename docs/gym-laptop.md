# Lift from your laptop

For the owner's own Mac, with Claude Code signed in. Nothing here is on the public site (ADR 0075).

## The first time
1. Open **Terminal**.
2. Paste this and press Return. Chrome opens on Lifting:

   ```sh
   mkdir -p ~/Developer && git clone --filter=blob:none -b claude/local-coach-plug-dyimj4 https://github.com/ejclark/domestique.git ~/Developer/domestique-gym && cd ~/Developer/domestique-gym && npm run gym
   ```
3. Click **Start** and allow the microphone.
4. Leave Chrome at 100% (**Command** and **0**). The page fills the window by itself, whatever its size.
5. In Chrome's **⋮** menu, choose **Cast, save, and share**, then **Cast**, then your TV.

Leave Terminal open while you lift. Control and C stops it.

## After that
```sh
cd ~/Developer/domestique-gym && npm run gym
```

## How fast it answers
Fifteen short questions on your plan, about two minutes:
```sh
cd ~/Developer/domestique-gym && npm run gym:measure
```

## A practice run
Saves nothing, on an address of its own, and starts empty every time. Control and C ends it:
```sh
cd ~/Developer/domestique-gym && npm run gym -- --day easy --practice
```

## Your lifts on your phone
This needs the version of Dec 26, 2026, 6:12 PM Central (`3dbf6cae`) or later on the laptop. One from before has no **Sign in** on its start screen, and its lifts stay on the laptop.

Once, on the laptop:
1. On the start screen, press **Sign in**, next to the name Lifting.
2. Untick any workout that was only a try.
3. Press **Sign in with Google**. A small window opens: pick the account your phone uses. It says which one that is and asks first. It closes by itself.
   Picked the wrong one? On the same page, **Use another account** takes your lifts out of it again. They all stay on the laptop.

From then on there is nothing to do. A few seconds after a workout the same place says **Past workouts synced**, and the lift is on your phone the next time you open Lifting there.
Keep the page and Terminal open until it does. With no internet it says **1 only on this laptop**, and the lift goes the next time you open the page.
A practice run never copies anything.

## Talking to it
Talk as you would to a trainer: "ready", "that's the set", "got nine", "too heavy". No name first.
It also hears your calls, the TV and whoever is with you. When it can't tell who a line was for, it asks "Was that for me?": say yes, or say it again. "Coach" in front settles it at once, if you like.
Pain or feeling faint counts at any moment. The **M** key turns the microphone off and on, and the buttons always work.

## Good to know
- The Mac stays awake by itself while this runs, also with the screen shared. Control and C lets it sleep again. Closing the lid still puts it to sleep.
- It needs Git and Node 18 or newer. Nothing is installed. Its branch holds the app as plain JavaScript, not as `main` does: whoever updates it makes that with `node tools/local/for-laptop.mts <a checkout of main>` (ADR 0153).
- A change pushed to this branch comes in by itself, on the start screen: a workout ends on the version it began with. In a practice run it comes in at your next rest.
- A change to the looks alone comes in at a rest of a real workout too. **Old look back**, or the **O** key, undoes it; if it hides the clock or a button, it undoes itself.
- Pictures of the lifts missing after an update? The Terminal window is still on the old version: Control and C, then start it again.
- Your lifts are in that browser at `http://localhost:8765`, and each is also a file in **Domestique lifts** in your home folder.
- If it says something is already running there, use the window that is open.
