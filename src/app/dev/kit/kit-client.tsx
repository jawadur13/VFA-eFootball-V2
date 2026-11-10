"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/toggle-chip";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { SaveBar } from "@/components/ui/save-bar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

/*
  The interactive half of /dev/kit. Sample data only — nothing here reads or
  writes the database; the confirm actions resolve locally.
*/

export function KitSelect() {
  return (
    <Select defaultValue="vpl">
      <SelectTrigger aria-label="Competition">
        <SelectValue placeholder="Competition" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="vpl">VFA Premier League</SelectItem>
        <SelectItem value="vcl">VFA Champions League</SelectItem>
        <SelectItem value="vcc">VFA Challenge Cup</SelectItem>
        <SelectItem value="vss">VFA Super Shield</SelectItem>
      </SelectContent>
    </Select>
  );
}

export function KitTabs() {
  return (
    <Tabs defaultValue="table">
      <TabsList>
        <TabsTrigger value="table">Table</TabsTrigger>
        <TabsTrigger value="fixtures">Fixtures</TabsTrigger>
        <TabsTrigger value="results">Results</TabsTrigger>
        <TabsTrigger value="stats">Stats</TabsTrigger>
        <TabsTrigger value="off" disabled>
          Disabled
        </TabsTrigger>
      </TabsList>
      <TabsContent value="table" className="text-body text-fg-muted">
        Table panel.
      </TabsContent>
      <TabsContent value="fixtures" className="text-body text-fg-muted">
        Fixtures panel.
      </TabsContent>
      <TabsContent value="results" className="text-body text-fg-muted">
        Results panel.
      </TabsContent>
      <TabsContent value="stats" className="text-body text-fg-muted">
        Stats panel.
      </TabsContent>
    </Tabs>
  );
}

type Pos = "GK" | "DEF" | "MID" | "FWD";

export function KitChips() {
  const [pos, setPos] = useState<Pos | null>(null);
  const [many, setMany] = useState<string | null>("c3");
  return (
    <div className="flex flex-col gap-4">
      <ChipGroup<Pos>
        label="Position"
        value={pos}
        onChange={setPos}
        allCount={48}
        options={[
          { value: "GK", label: "Goalkeepers", count: 6 },
          { value: "DEF", label: "Defenders", count: 16 },
          { value: "MID", label: "Midfielders", count: 15 },
          { value: "FWD", label: "Forwards", count: 11 },
        ]}
      />
      <ChipGroup
        label="Scrolling group"
        scroll
        value={many}
        onChange={setMany}
        options={Array.from({ length: 12 }, (_, i) => ({
          value: `c${i}`,
          label: `Category ${i + 1}`,
          count: i * 3,
        }))}
      />
    </div>
  );
}

const ok = async () => {
  await new Promise((r) => setTimeout(r, 400));
  return { error: null };
};

export function KitConfirm() {
  return (
    <div className="flex flex-wrap gap-2">
      <ConfirmAction
        trigger={<Button variant="destructive">Delete (no phrase)</Button>}
        title="Delete this result?"
        body="The table and stats recalculate. Sample only — nothing is deleted."
        confirmLabel="Delete"
        onConfirm={ok}
        successMessage="Deleted (sample)"
        undo={{ run: ok }}
      />
      <ConfirmAction
        trigger={<Button variant="outline">Close season (phrase)</Button>}
        title="Close Season 08?"
        body="Type the phrase to enable Confirm. Sample only."
        phrase="season-08"
        confirmLabel="Close season"
        onConfirm={async () => ({ error: "Sample error: shown inline, dialog stays open." })}
      />
      <ConfirmAction
        trigger={<Button variant="secondary">Non-destructive</Button>}
        title="Publish the fixtures?"
        destructive={false}
        confirmLabel="Publish"
        onConfirm={ok}
        successMessage="Published (sample)"
      />
    </div>
  );
}

export function KitSaveBar() {
  const [count, setCount] = useState(0);
  const [pending, setPending] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setCount((c) => c + 1)}>
          Make a change
        </Button>
        <Button variant="ghost" onClick={() => setCount(0)}>
          Reset
        </Button>
      </div>
      <SaveBar
        count={count}
        pending={pending}
        onDiscard={() => setCount(0)}
        onSave={() => {
          setPending(true);
          setTimeout(() => {
            setPending(false);
            setCount(0);
          }, 600);
        }}
      />
    </div>
  );
}

export function KitSheet() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline">Open sheet</Button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Filters</SheetTitle>
          <SheetDescription>Drag the handle down 80px or more to close.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-2 py-4 text-body text-fg-body">
          {Array.from({ length: 8 }, (_, i) => (
            <p key={i}>Sheet row {i + 1}</p>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
