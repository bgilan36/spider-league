import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { HelpCircle, Upload, Trophy, Target, Shield, Zap } from "lucide-react";
import { TOURNAMENT } from "@/lib/tournament";

export const HowItWorksModal = () => {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Rules and guide">
          <HelpCircle className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl sm:max-w-2xl w-[95vw] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl">Spider League Rules & Guide</DialogTitle>
          <DialogDescription>
            How the weekly Spider Cup tournament works.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          <section>
            <h3 className="text-lg font-semibold mb-3 flex items-center">
              <Upload className="mr-2 h-5 w-5 text-primary" />
              Weekly Spider Cup
            </h3>
            <div className="space-y-2 text-sm">
              <p>1. <strong>Catch spiders all week:</strong> Photograph real spiders you find to identify their species and generate tournament stats.</p>
              <p>2. <strong>Enter up to {TOURNAMENT.MAX_ENTRIES_PER_USER} contenders:</strong> Your top {TOURNAMENT.MAX_ENTRIES_PER_USER} fresh catches from the week are entered automatically, or tap Swap on Home to pick your lineup.</p>
              <p>3. <strong>Entries lock {TOURNAMENT.LOCK_LABEL}:</strong> Every real spider entered that week is seeded into the single-elimination Spider Cup bracket.</p>
              <p>4. <strong>Sunday night reveal:</strong> Watch the Spider Cup play out round by round and climb the Global Leaderboard.</p>
            </div>
          </section>

          <section>
            <h3 className="text-lg font-semibold mb-3 flex items-center">
              <Target className="mr-2 h-5 w-5 text-primary" />
              Combat Stats
            </h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="flex items-center">
                <Trophy className="mr-2 h-4 w-4" />
                <div>
                  <strong>Hit Points:</strong> Health/endurance
                </div>
              </div>
              <div className="flex items-center">
                <Target className="mr-2 h-4 w-4" />
                <div>
                  <strong>Damage:</strong> Attack power
                </div>
              </div>
              <div className="flex items-center">
                <Zap className="mr-2 h-4 w-4" />
                <div>
                  <strong>Speed:</strong> Initiative & agility
                </div>
              </div>
              <div className="flex items-center">
                <Shield className="mr-2 h-4 w-4" />
                <div>
                  <strong>Defense:</strong> Damage resistance
                </div>
              </div>
              <div className="flex items-center">
                <div className="w-4 h-4 mr-2 bg-purple-500 rounded-full" />
                <div>
                  <strong>Venom:</strong> Special poison attacks
                </div>
              </div>
              <div className="flex items-center">
                <div className="w-4 h-4 mr-2 bg-blue-500 rounded-full" />
                <div>
                  <strong>Webcraft:</strong> Web-based abilities
                </div>
              </div>
            </div>
          </section>

          <section>
            <h3 className="text-lg font-semibold mb-3">Power & Rarity</h3>
            <p className="text-sm text-muted-foreground">
              Power summarizes overall strength and seeds the weekly bracket. Matchups are decided by head-to-head stat rounds, so lower seeds can still pull off upsets.
            </p>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
};
