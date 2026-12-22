# glop-core

The shared rules for making game assets. Each kind of work, called an **area**, is its own project built on this one. The core never knows which areas exist.

Draft of format 1. The dashboard is not built yet. Work on it from any project that imports it. Every change goes through a [pull request](AGENTS.md#proposing-a-change).

## How it fits together

- An **area** declares its stages, checks, tools and who may approve. See [area.schema.json](schema/area.schema.json).
- An **asset** has parts. One part at one stage is a **step**. See [asset.schema.json](schema/asset.schema.json).
- A step lists its files and one **report**: the results of its checks and a review.
- A report belongs to one **revision**, a fingerprint of the files and everything they were built on. Change any of them and the approval stops counting.
- **Status** is always worked out from the above. There is no field to write it in.

[words.json](words.json) gives every term one meaning and lists the words it replaces.

## Where an area can add its own things

1. **Its lists.** Stages, checks and tools in its area file.
2. **Its data.** Extra fields go in `data`, and the area must declare their shape. The core validates them and never reads them.
3. **Its viewer.** One component that shows a step's files (planned with the dashboard).

There is no fourth way. [AGENTS.md](AGENTS.md) says what to do when something doesn't fit.

## Run it

~~~sh
pip install -r requirements.txt
python status.py AREA.json ASSET.json --files PROJECT
python -m unittest discover -s tests
~~~
