// App code reaches a copied module through the one alias an app has: "@/foundry/<id>".
import { Badge, describe } from "@/foundry/spike-lib/src/index";

export default function Page() {
  return (
    <main>
      <p>{describe(["alpha", "beta"])}</p>
      <Badge part={1} whole={4} />
    </main>
  );
}
