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

## Talking to it
Talk as you would to a trainer: "ready", "that's the set", "got nine", "too heavy". No name first.
It also hears your calls, the TV and whoever is with you. When it can't tell who a line was for, it asks "Was that for me?": say yes, or say it again. "Coach" in front settles it at once, if you like.
Pain or feeling faint counts at any moment. The **M** key turns the microphone off and on, and the buttons always work.

## Good to know
- It needs Git and Node 18 or newer. Nothing is installed.
- A change pushed to this branch comes in by itself, on the start screen: a workout ends on the version it began with. In a practice run it comes in at your next rest.
- Your lifts are in that browser at `http://localhost:8765`, and each is also a file in **Domestique lifts** in your home folder. They don't reach your phone yet.
- If it says something is already running there, use the window that is open.
