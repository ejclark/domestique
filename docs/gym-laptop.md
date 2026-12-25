# Lift from your laptop

For the owner's own Mac, with Claude Code signed in. Nothing here is on the public site (ADR 0075).

## The first time
1. Open **Terminal**.
2. Paste this and press Return. Chrome opens on Lifting:

   ```sh
   git clone -b claude/local-coach-plug-dyimj4 https://github.com/ejclark/domestique.git ~/domestique-gym && cd ~/domestique-gym && npm run gym
   ```
3. Click **Start** and allow the microphone.
4. Press **Command** and **+** until the lift is on the left and a big **Done** is on the right (about 175%). Chrome remembers it.
5. In Chrome's **⋮** menu, choose **Cast, save, and share**, then **Cast**, then your TV.

Leave Terminal open while you lift. Control and C stops it.

## After that
```sh
cd ~/domestique-gym && npm run gym
```

## How fast it answers
Fifteen short questions on your plan, about two minutes:
```sh
cd ~/domestique-gym && npm run gym:measure
```

## Good to know
- A change pushed to this branch, or saved in that folder, is on the screen at your next rest. New looks show at once.
- Your lifts are in that browser at `http://localhost:8765`, and each is also a file in **Domestique lifts** in your home folder. They don't reach your phone yet.
- If it says something is already running there, use the window that is open.
