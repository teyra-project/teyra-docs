# Entities and geometry

In [`std/game/ecs`](/en/sdk/api/std/game/ecs/) the world owns entity lifetimes. Each `ComponentStore<T>` holds one kind of data, so you can update health independently of position.

## Remove entities after traversal

Register health as an integer component. The query `world.query(required, optional, excluded)` returns live entities with every required component and no excluded components. Optional component IDs are validated and may be absent on a match. Results follow ascending entity index order.

<<< @/../examples/world-commands-test.te{te}

Here `0` means death. A missing value is handled separately. `commands.destroy` queues work. Storage changes when `apply` runs. A new player can reuse an index with a different generation. Keep the whole entity ID.

**Queue failure.** [`apply`](/en/sdk/api/std/game/ecs/#item-CommandBuffer.apply) executes commands in order and returns the entities it created. A failure leaves earlier changes in place. The failing command and everything after it remain queued. Enqueuing the whole batch again can create duplicates.

## Ray intersection

In [`std/game/math`](/en/sdk/api/std/game/math/) a hit lies at `origin + direction * t`. The direction below has length 2. The ray travels 8 units at `t = 4`. To compare distances along different rays, normalize their directions or measure the distance to each hit point.

<<< @/../examples/game-ray-test.te{te}

Inspect `hit` first. A miss is an ordinary query result. An error can occur earlier, for example when constructing a ray with zero direction.
