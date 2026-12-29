export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "12.2.3"
  }
  public: {
    Tables: {
      app_events: {
        Row: {
          created_at: string
          event: string
          id: string
          props: NonNullable<Json>
          user_id: string | null
          week_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          id?: string
          props?: NonNullable<Json>
          user_id?: string | null
          week_id?: string | null
        }
        Update: {
          created_at?: string
          event?: string
          id?: string
          props?: NonNullable<Json>
          user_id?: string | null
          week_id?: string | null
        }
        Relationships: []
      }
      badges: {
        Row: {
          color: string
          created_at: string
          criteria: NonNullable<Json>
          description: string
          icon: string
          id: string
          name: string
          rarity: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          criteria?: NonNullable<Json>
          description: string
          icon: string
          id?: string
          name: string
          rarity?: string
        }
        Update: {
          color?: string
          created_at?: string
          criteria?: NonNullable<Json>
          description?: string
          icon?: string
          id?: string
          name?: string
          rarity?: string
        }
        Relationships: []
      }
      battle_audit_log: {
        Row: {
          action: string
          battle_id: string
          id: string
          modified_at: string
          modified_by: string | null
          new_values: Json | null
          old_values: Json | null
        }
        ComputedFields: never
        Insert: {
          action: string
          battle_id: string
          id?: string
          modified_at?: string
          modified_by?: string | null
          new_values?: Json | null
          old_values?: Json | null
        }
        Update: {
          action?: string
          battle_id?: string
          id?: string
          modified_at?: string
          modified_by?: string | null
          new_values?: Json | null
          old_values?: Json | null
        }
        Relationships: []
      }
      battle_challenges: {
        Row: {
          accepter_consented_at: string | null
          accepter_id: string | null
          accepter_spider_id: string | null
          battle_id: string | null
          challenge_message: string | null
          challenger_consented_at: string | null
          challenger_id: string
          challenger_spider_id: string
          challenger_stances: Json | null
          created_at: string
          expires_at: string
          id: string
          idempotency_key: string | null
          is_all_or_nothing: boolean
          league_id: string | null
          loser_spider_id: string | null
          responded_at: string | null
          status: string
          target_user_id: string | null
          winner_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepter_consented_at?: string | null
          accepter_id?: string | null
          accepter_spider_id?: string | null
          battle_id?: string | null
          challenge_message?: string | null
          challenger_consented_at?: string | null
          challenger_id: string
          challenger_spider_id: string
          challenger_stances?: Json | null
          created_at?: string
          expires_at?: string
          id?: string
          idempotency_key?: string | null
          is_all_or_nothing?: boolean
          league_id?: string | null
          loser_spider_id?: string | null
          responded_at?: string | null
          status?: string
          target_user_id?: string | null
          winner_id?: string | null
        }
        Update: {
          accepter_consented_at?: string | null
          accepter_id?: string | null
          accepter_spider_id?: string | null
          battle_id?: string | null
          challenge_message?: string | null
          challenger_consented_at?: string | null
          challenger_id?: string
          challenger_spider_id?: string
          challenger_stances?: Json | null
          created_at?: string
          expires_at?: string
          id?: string
          idempotency_key?: string | null
          is_all_or_nothing?: boolean
          league_id?: string | null
          loser_spider_id?: string | null
          responded_at?: string | null
          status?: string
          target_user_id?: string | null
          winner_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "battle_challenges_accepter_spider_id_fkey"
            columns: ["accepter_spider_id"]
            isOneToOne: false
            referencedRelation: "spiders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "battle_challenges_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "battles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "battle_challenges_challenger_spider_id_fkey"
            columns: ["challenger_spider_id"]
            isOneToOne: false
            referencedRelation: "spiders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "battle_challenges_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "private_leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "battle_challenges_loser_spider_id_fkey"
            columns: ["loser_spider_id"]
            isOneToOne: false
            referencedRelation: "spiders"
            referencedColumns: ["id"]
          },
        ]
      }
      battle_turns: {
        Row: {
          action_payload: NonNullable<Json>
          action_type: string
          actor_user_id: string
          battle_id: string
          created_at: string
          id: string
          result_payload: NonNullable<Json>
          turn_index: number
        }
        ComputedFields: never
        Insert: {
          action_payload?: NonNullable<Json>
          action_type: string
          actor_user_id: string
          battle_id: string
          created_at?: string
          id?: string
          result_payload?: NonNullable<Json>
          turn_index: number
        }
        Update: {
          action_payload?: NonNullable<Json>
          action_type?: string
          actor_user_id?: string
          battle_id?: string
          created_at?: string
          id?: string
          result_payload?: NonNullable<Json>
          turn_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "battle_turns_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "battles"
            referencedColumns: ["id"]
          },
        ]
      }
      battles: {
        Row: {
          autoplay_user_id: string | null
          awaiting_action: string | null
          awaiting_user_id: string | null
          battle_log: Json | null
          challenge_id: string | null
          created_at: string | null
          current_turn_user_id: string | null
          id: string
          idempotency_key: string | null
          is_active: boolean | null
          is_demo: boolean
          is_pvp: boolean
          league_id: string | null
          mode: string
          p1_current_hp: number | null
          p2_current_hp: number | null
          rng_seed: string
          share_image_url: string | null
          stakes_type: string
          stances: NonNullable<Json>
          team_a: NonNullable<Json>
          team_b: NonNullable<Json>
          turn_count: number | null
          turn_deadline: string | null
          type: Database["public"]["Enums"]["battle_type"]
          winner: Database["public"]["Enums"]["battle_winner"] | null
        }
        ComputedFields: never
        Insert: {
          autoplay_user_id?: string | null
          awaiting_action?: string | null
          awaiting_user_id?: string | null
          battle_log?: Json | null
          challenge_id?: string | null
          created_at?: string | null
          current_turn_user_id?: string | null
          id?: string
          idempotency_key?: string | null
          is_active?: boolean | null
          is_demo?: boolean
          is_pvp?: boolean
          league_id?: string | null
          mode?: string
          p1_current_hp?: number | null
          p2_current_hp?: number | null
          rng_seed: string
          share_image_url?: string | null
          stakes_type?: string
          stances?: NonNullable<Json>
          team_a: NonNullable<Json>
          team_b: NonNullable<Json>
          turn_count?: number | null
          turn_deadline?: string | null
          type?: Database["public"]["Enums"]["battle_type"]
          winner?: Database["public"]["Enums"]["battle_winner"] | null
        }
        Update: {
          autoplay_user_id?: string | null
          awaiting_action?: string | null
          awaiting_user_id?: string | null
          battle_log?: Json | null
          challenge_id?: string | null
          created_at?: string | null
          current_turn_user_id?: string | null
          id?: string
          idempotency_key?: string | null
          is_active?: boolean | null
          is_demo?: boolean
          is_pvp?: boolean
          league_id?: string | null
          mode?: string
          p1_current_hp?: number | null
          p2_current_hp?: number | null
          rng_seed?: string
          share_image_url?: string | null
          stakes_type?: string
          stances?: NonNullable<Json>
          team_a?: NonNullable<Json>
          team_b?: NonNullable<Json>
          turn_count?: number | null
          turn_deadline?: string | null
          type?: Database["public"]["Enums"]["battle_type"]
          winner?: Database["public"]["Enums"]["battle_winner"] | null
        }
        Relationships: [
          {
            foreignKeyName: "battles_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "battle_challenges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "battles_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "private_leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      brackets: {
        Row: {
          champion_participant_id: string | null
          created_at: string
          final_recap: string | null
          id: string
          participants: NonNullable<Json>
          pod_id: string | null
          simulated_at: string | null
          size: number
          type: string
          upset_match_id: string | null
          week_id: string
        }
        ComputedFields: never
        Insert: {
          champion_participant_id?: string | null
          created_at?: string
          final_recap?: string | null
          id?: string
          participants?: NonNullable<Json>
          pod_id?: string | null
          simulated_at?: string | null
          size: number
          type: string
          upset_match_id?: string | null
          week_id: string
        }
        Update: {
          champion_participant_id?: string | null
          created_at?: string
          final_recap?: string | null
          id?: string
          participants?: NonNullable<Json>
          pod_id?: string | null
          simulated_at?: string | null
          size?: number
          type?: string
          upset_match_id?: string | null
          week_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "brackets_pod_id_fkey"
            columns: ["pod_id"]
            isOneToOne: false
            referencedRelation: "private_leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brackets_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "game_weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_mentions: {
        Row: {
          created_at: string
          id: string
          mentioned_user_id: string
          mentioner_user_id: string
          message_id: string
          message_preview: string
          read_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mentioned_user_id: string
          mentioner_user_id: string
          message_id: string
          message_preview?: string
          read_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          mentioned_user_id?: string
          mentioner_user_id?: string
          message_id?: string
          message_preview?: string
          read_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_mentions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "global_chat_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          content: string
          created_at: string
          id: string
          likes_count: number
          parent_comment_id: string | null
          post_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          likes_count?: number
          parent_comment_id?: string | null
          post_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          likes_count?: number
          parent_comment_id?: string | null
          post_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_parent_comment_id_fkey"
            columns: ["parent_comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      email_log: {
        Row: {
          created_at: string
          error: string | null
          id: string
          kind: string
          status: string
          subject: string | null
          user_id: string
          week_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          kind: string
          status?: string
          subject?: string | null
          user_id: string
          week_id: string
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          kind?: string
          status?: string
          subject?: string | null
          user_id?: string
          week_id?: string
        }
        Relationships: []
      }
      feedback_submissions: {
        Row: {
          created_at: string
          email_id: string | null
          id: string
          message: string
          sent_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_id?: string | null
          id: string
          message: string
          sent_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          email_id?: string | null
          id?: string
          message?: string
          sent_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      game_weeks: {
        Row: {
          champion_spider_id: string | null
          created_at: string
          display_name: string | null
          id: string
          is_test: boolean
          locks_at: string
          no_cup_reason: string | null
          published_at: string | null
          starts_at: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          champion_spider_id?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          is_test?: boolean
          locks_at: string
          no_cup_reason?: string | null
          published_at?: string | null
          starts_at: string
          status?: string
          updated_at?: string
        }
        Update: {
          champion_spider_id?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          is_test?: boolean
          locks_at?: string
          no_cup_reason?: string | null
          published_at?: string | null
          starts_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      global_chat_messages: {
        Row: {
          created_at: string
          id: string
          message: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          user_id?: string
        }
        Relationships: []
      }
      likes: {
        Row: {
          comment_id: string | null
          created_at: string
          id: string
          post_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id?: string | null
          created_at?: string
          id?: string
          post_id?: string | null
          user_id: string
        }
        Update: {
          comment_id?: string | null
          created_at?: string
          id?: string
          post_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "likes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      local_legend_winners: {
        Row: {
          city_key: string
          created_at: string
          id: string
          power_score: number
          spider_id: string
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          city_key: string
          created_at?: string
          id?: string
          power_score: number
          spider_id: string
          user_id: string
          week_start: string
        }
        Update: {
          city_key?: string
          created_at?: string
          id?: string
          power_score?: number
          spider_id?: string
          user_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "local_legend_winners_spider_id_fkey"
            columns: ["spider_id"]
            isOneToOne: false
            referencedRelation: "spiders"
            referencedColumns: ["id"]
          },
        ]
      }
      login_streaks: {
        Row: {
          created_at: string
          current_streak: number
          id: string
          last_login_date: string
          longest_streak: number
          streak_power_bonus: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_streak?: number
          id?: string
          last_login_date?: string
          longest_streak?: number
          streak_power_bonus?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_streak?: number
          id?: string
          last_login_date?: string
          longest_streak?: number
          streak_power_bonus?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      matches: {
        Row: {
          bracket_id: string
          commentary: string | null
          created_at: string
          id: string
          is_upset: boolean
          round_number: number
          rounds: NonNullable<Json>
          slot: number
          spider_a_id: string | null
          spider_b_id: string | null
          winner_id: string | null
        }
        ComputedFields: never
        Insert: {
          bracket_id: string
          commentary?: string | null
          created_at?: string
          id?: string
          is_upset?: boolean
          round_number: number
          rounds?: NonNullable<Json>
          slot: number
          spider_a_id?: string | null
          spider_b_id?: string | null
          winner_id?: string | null
        }
        Update: {
          bracket_id?: string
          commentary?: string | null
          created_at?: string
          id?: string
          is_upset?: boolean
          round_number?: number
          rounds?: NonNullable<Json>
          slot?: number
          spider_a_id?: string | null
          spider_b_id?: string | null
          winner_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matches_bracket_id_fkey"
            columns: ["bracket_id"]
            isOneToOne: false
            referencedRelation: "brackets"
            referencedColumns: ["id"]
          },
        ]
      }
      matchups: {
        Row: {
          battle_id: string | null
          created_at: string | null
          id: string
          pod_league_id: string | null
          result: Database["public"]["Enums"]["matchup_result"] | null
          season_id: string
          team_a: Json | null
          team_b: Json | null
          updated_at: string | null
          user_a_id: string
          user_b_id: string
          week_id: string
        }
        ComputedFields: never
        Insert: {
          battle_id?: string | null
          created_at?: string | null
          id?: string
          pod_league_id?: string | null
          result?: Database["public"]["Enums"]["matchup_result"] | null
          season_id: string
          team_a?: Json | null
          team_b?: Json | null
          updated_at?: string | null
          user_a_id: string
          user_b_id: string
          week_id: string
        }
        Update: {
          battle_id?: string | null
          created_at?: string | null
          id?: string
          pod_league_id?: string | null
          result?: Database["public"]["Enums"]["matchup_result"] | null
          season_id?: string
          team_a?: Json | null
          team_b?: Json | null
          updated_at?: string | null
          user_a_id?: string
          user_b_id?: string
          week_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "matchups_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "battles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matchups_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matchups_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      pod_chat_likes: {
        Row: {
          created_at: string
          id: string
          league_id: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          league_id: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          league_id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pod_chat_likes_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "private_leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pod_chat_likes_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "pod_chat_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      pod_chat_messages: {
        Row: {
          created_at: string
          id: string
          league_id: string
          message: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          league_id: string
          message: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          league_id?: string
          message?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pod_chat_messages_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "private_leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      pod_chat_replies: {
        Row: {
          created_at: string
          id: string
          league_id: string
          message: string
          message_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          league_id: string
          message: string
          message_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          league_id?: string
          message?: string
          message_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pod_chat_replies_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "private_leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pod_chat_replies_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "pod_chat_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      pod_season_standings: {
        Row: {
          best_finish: number | null
          championships: number
          id: string
          pod_id: string
          points: number
          season_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          best_finish?: number | null
          championships?: number
          id?: string
          pod_id: string
          points?: number
          season_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          best_finish?: number | null
          championships?: number
          id?: string
          pod_id?: string
          points?: number
          season_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pod_season_standings_pod_id_fkey"
            columns: ["pod_id"]
            isOneToOne: false
            referencedRelation: "private_leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      pod_season_week_points: {
        Row: {
          finish: number | null
          is_champion: boolean
          pod_id: string
          points: number
          season_id: string
          user_id: string
          week_id: string
        }
        ComputedFields: never
        Insert: {
          finish?: number | null
          is_champion?: boolean
          pod_id: string
          points: number
          season_id: string
          user_id: string
          week_id: string
        }
        Update: {
          finish?: number | null
          is_champion?: boolean
          pod_id?: string
          points?: number
          season_id?: string
          user_id?: string
          week_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pod_season_week_points_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "game_weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      pokes: {
        Row: {
          created_at: string
          id: string
          poked_user_id: string
          poker_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          poked_user_id: string
          poker_user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          poked_user_id?: string
          poker_user_id?: string
        }
        Relationships: []
      }
      posts: {
        Row: {
          comments_count: number
          content: string
          created_at: string
          id: string
          likes_count: number
          shares_count: number
          tags: string[] | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comments_count?: number
          content: string
          created_at?: string
          id?: string
          likes_count?: number
          shares_count?: number
          tags?: string[] | null
          updated_at?: string
          user_id: string
        }
        Update: {
          comments_count?: number
          content?: string
          created_at?: string
          id?: string
          likes_count?: number
          shares_count?: number
          tags?: string[] | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      private_league_invites: {
        Row: {
          created_at: string
          created_by: string
          expires_at: string | null
          id: string
          is_active: boolean
          league_id: string
          max_uses: number | null
          token: string
          use_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          league_id: string
          max_uses?: number | null
          token: string
          use_count?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          league_id?: string
          max_uses?: number | null
          token?: string
          use_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "private_league_invites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "private_league_invites_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "private_leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      private_league_join_requests: {
        Row: {
          created_at: string
          id: string
          league_id: string
          message: string | null
          responded_at: string | null
          responded_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          league_id: string
          message?: string | null
          responded_at?: string | null
          responded_by?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          league_id?: string
          message?: string | null
          responded_at?: string | null
          responded_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "private_league_join_requests_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "private_leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      private_league_members: {
        Row: {
          id: string
          joined_at: string
          league_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          joined_at?: string
          league_id: string
          role?: string
          user_id: string
        }
        Update: {
          id?: string
          joined_at?: string
          league_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "private_league_members_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "private_leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "private_league_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      private_leagues: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          is_active: boolean
          is_discoverable: boolean
          name: string
          owner_id: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_discoverable?: boolean
          name: string
          owner_id: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_discoverable?: boolean
          name?: string
          owner_id?: string
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "private_leagues_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_settings: {
        Row: {
          created_at: string
          email_communications_enabled: boolean
          friday_reminder_email: boolean
          google_id: string | null
          has_completed_first_skirmish: boolean | null
          has_completed_onboarding: boolean | null
          id: string
          rookie_rewards_claimed: string[]
          rookie_season_completed: boolean
          rookie_season_dismissed: boolean
          share_spider_locations: boolean
          unsubscribe_token: string
          updated_at: string
          weekly_results_email: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_communications_enabled?: boolean
          friday_reminder_email?: boolean
          google_id?: string | null
          has_completed_first_skirmish?: boolean | null
          has_completed_onboarding?: boolean | null
          id: string
          rookie_rewards_claimed?: string[]
          rookie_season_completed?: boolean
          rookie_season_dismissed?: boolean
          share_spider_locations?: boolean
          unsubscribe_token?: string
          updated_at?: string
          weekly_results_email?: boolean
        }
        Update: {
          created_at?: string
          email_communications_enabled?: boolean
          friday_reminder_email?: boolean
          google_id?: string | null
          has_completed_first_skirmish?: boolean | null
          has_completed_onboarding?: boolean | null
          id?: string
          rookie_rewards_claimed?: string[]
          rookie_season_completed?: boolean
          rookie_season_dismissed?: boolean
          share_spider_locations?: boolean
          unsubscribe_token?: string
          updated_at?: string
          weekly_results_email?: boolean
        }
        Relationships: []
      }
      profile_wall_likes: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_wall_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "profile_wall_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_wall_posts: {
        Row: {
          created_at: string
          id: string
          message: string
          poster_user_id: string
          profile_user_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          poster_user_id: string
          profile_user_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          poster_user_id?: string
          profile_user_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      profile_wall_replies: {
        Row: {
          created_at: string
          id: string
          message: string
          post_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          post_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          post_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_wall_replies_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "profile_wall_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_wall_spider_reactions: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_wall_spider_reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "profile_wall_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          current_win_streak: number
          display_name: string | null
          id: string
          is_demo: boolean
          longest_win_streak: number
          rating_elo: number | null
          season_losses: number | null
          season_ties: number | null
          season_wins: number | null
          updated_at: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          current_win_streak?: number
          display_name?: string | null
          id: string
          is_demo?: boolean
          longest_win_streak?: number
          rating_elo?: number | null
          season_losses?: number | null
          season_ties?: number | null
          season_wins?: number | null
          updated_at?: string
          xp?: number
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          current_win_streak?: number
          display_name?: string | null
          id?: string
          is_demo?: boolean
          longest_win_streak?: number
          rating_elo?: number | null
          season_losses?: number | null
          season_ties?: number | null
          season_wins?: number | null
          updated_at?: string
          xp?: number
        }
        Relationships: []
      }
      rarity_thresholds: {
        Row: {
          id: number
          p50: number
          p80: number
          p93: number
          p98: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          p50: number
          p80: number
          p93: number
          p98: number
          updated_at?: string
        }
        Update: {
          id?: number
          p50?: number
          p80?: number
          p93?: number
          p98?: number
          updated_at?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          created_at: string
          id: string
          invitee_id: string
          inviter_id: string
          qualified_at: string | null
          source: string
          source_ref: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invitee_id: string
          inviter_id: string
          qualified_at?: string | null
          source?: string
          source_ref?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          invitee_id?: string
          inviter_id?: string
          qualified_at?: string | null
          source?: string
          source_ref?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_invitee_id_fkey"
            columns: ["invitee_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      result_views: {
        Row: {
          first_viewed_at: string
          reached_champion: boolean
          updated_at: string
          user_id: string
          week_id: string
        }
        ComputedFields: never
        Insert: {
          first_viewed_at?: string
          reached_champion?: boolean
          updated_at?: string
          user_id: string
          week_id: string
        }
        Update: {
          first_viewed_at?: string
          reached_champion?: boolean
          updated_at?: string
          user_id?: string
          week_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "result_views_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "game_weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      roadmap_items: {
        Row: {
          category: string
          created_at: string
          description: string
          id: string
          priority: string
          status: string
          title: string
          updated_at: string
          upvote_count: number
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          description: string
          id?: string
          priority: string
          status: string
          title: string
          updated_at?: string
          upvote_count?: number
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          id?: string
          priority?: string
          status?: string
          title?: string
          updated_at?: string
          upvote_count?: number
        }
        Relationships: []
      }
      roadmap_upvotes: {
        Row: {
          created_at: string
          id: string
          roadmap_item_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          roadmap_item_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          roadmap_item_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roadmap_upvotes_roadmap_item_id_fkey"
            columns: ["roadmap_item_id"]
            isOneToOne: false
            referencedRelation: "roadmap_items"
            referencedColumns: ["id"]
          },
        ]
      }
      roster_slot_bonuses: {
        Row: {
          created_at: string
          expires_at: string
          reason: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          reason?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          reason?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roster_slot_bonuses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      seasons: {
        Row: {
          created_at: string | null
          current_week_number: number | null
          end_date: string
          id: string
          name: string
          start_date: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          current_week_number?: number | null
          end_date: string
          id?: string
          name: string
          start_date: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          current_week_number?: number | null
          end_date?: string
          id?: string
          name?: string
          start_date?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      species_collected: {
        Row: {
          best_power: number
          best_spider_id: string
          common_name: string
          count: number
          first_caught_at: string
          first_spider_id: string
          species_slug: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          best_power?: number
          best_spider_id: string
          common_name: string
          count?: number
          first_caught_at?: string
          first_spider_id: string
          species_slug: string
          updated_at?: string
          user_id: string
        }
        Update: {
          best_power?: number
          best_spider_id?: string
          common_name?: string
          count?: number
          first_caught_at?: string
          first_spider_id?: string
          species_slug?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      species_id_config: {
        Row: {
          escalation_enabled: boolean
          id: number
          min_confidence: number
          min_margin: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          escalation_enabled?: boolean
          id?: number
          min_confidence?: number
          min_margin?: number
          updated_at?: string
        }
        Update: {
          escalation_enabled?: boolean
          id?: number
          min_confidence?: number
          min_margin?: number
          updated_at?: string
        }
        Relationships: []
      }
      species_id_feedback: {
        Row: {
          candidates: Json | null
          confirmed_species: string
          created_at: string
          id: string
          is_correct: boolean
          note: string | null
          predicted_confidence: number | null
          predicted_species: string
          tier_used: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          candidates?: Json | null
          confirmed_species: string
          created_at?: string
          id?: string
          is_correct: boolean
          note?: string | null
          predicted_confidence?: number | null
          predicted_species: string
          tier_used?: string | null
          user_id: string
        }
        Update: {
          candidates?: Json | null
          confirmed_species?: string
          created_at?: string
          id?: string
          is_correct?: boolean
          note?: string | null
          predicted_confidence?: number | null
          predicted_species?: string
          tier_used?: string | null
          user_id?: string
        }
        Relationships: []
      }
      spider_of_the_day: {
        Row: {
          created_at: string
          featured_date: string
          id: string
          power_bonus: number
          spider_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          featured_date?: string
          id?: string
          power_bonus?: number
          spider_id: string
        }
        Update: {
          created_at?: string
          featured_date?: string
          id?: string
          power_bonus?: number
          spider_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "spider_of_the_day_spider_id_fkey"
            columns: ["spider_id"]
            isOneToOne: false
            referencedRelation: "spiders"
            referencedColumns: ["id"]
          },
        ]
      }
      spider_skirmishes: {
        Row: {
          created_at: string
          id: string
          idempotency_key: string
          initiator_user_id: string
          matchup_score: number
          opponent_spider_id: string
          opponent_spider_snapshot: NonNullable<Json>
          player_spider_id: string
          player_spider_snapshot: NonNullable<Json>
          rewards: NonNullable<Json>
          rng_seed: string
          turn_log: NonNullable<Json>
          winner_side: string
          winner_spider_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          idempotency_key: string
          initiator_user_id: string
          matchup_score?: number
          opponent_spider_id: string
          opponent_spider_snapshot?: NonNullable<Json>
          player_spider_id: string
          player_spider_snapshot?: NonNullable<Json>
          rewards?: NonNullable<Json>
          rng_seed: string
          turn_log?: NonNullable<Json>
          winner_side: string
          winner_spider_id: string
        }
        Update: {
          created_at?: string
          id?: string
          idempotency_key?: string
          initiator_user_id?: string
          matchup_score?: number
          opponent_spider_id?: string
          opponent_spider_snapshot?: NonNullable<Json>
          player_spider_id?: string
          player_spider_snapshot?: NonNullable<Json>
          rewards?: NonNullable<Json>
          rng_seed?: string
          turn_log?: NonNullable<Json>
          winner_side?: string
          winner_spider_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "spider_skirmishes_opponent_spider_id_fkey"
            columns: ["opponent_spider_id"]
            isOneToOne: false
            referencedRelation: "spiders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spider_skirmishes_player_spider_id_fkey"
            columns: ["player_spider_id"]
            isOneToOne: false
            referencedRelation: "spiders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spider_skirmishes_winner_spider_id_fkey"
            columns: ["winner_spider_id"]
            isOneToOne: false
            referencedRelation: "spiders"
            referencedColumns: ["id"]
          },
        ]
      }
      spider_species: {
        Row: {
          aliases: string[]
          base_stats: NonNullable<Json>
          common_name: string
          created_at: string
          danger: string
          diagnostic_features: string
          family: string
          habitat: string
          harmful_reason: string | null
          image_credit: string | null
          image_url: string | null
          is_native: boolean
          scientific_name: string
          size_max_mm: number
          size_min_mm: number
          slug: string
          special_abilities: string[]
          speed_type: string
          summary: string | null
          updated_at: string
          us_range: string
          venom_potency: number
          web_builder: boolean
          wikipedia_url: string | null
        }
        ComputedFields: never
        Insert: {
          aliases?: string[]
          base_stats: NonNullable<Json>
          common_name: string
          created_at?: string
          danger?: string
          diagnostic_features: string
          family: string
          habitat: string
          harmful_reason?: string | null
          image_credit?: string | null
          image_url?: string | null
          is_native?: boolean
          scientific_name: string
          size_max_mm: number
          size_min_mm: number
          slug: string
          special_abilities?: string[]
          speed_type?: string
          summary?: string | null
          updated_at?: string
          us_range: string
          venom_potency?: number
          web_builder?: boolean
          wikipedia_url?: string | null
        }
        Update: {
          aliases?: string[]
          base_stats?: NonNullable<Json>
          common_name?: string
          created_at?: string
          danger?: string
          diagnostic_features?: string
          family?: string
          habitat?: string
          harmful_reason?: string | null
          image_credit?: string | null
          image_url?: string | null
          is_native?: boolean
          scientific_name?: string
          size_max_mm?: number
          size_min_mm?: number
          slug?: string
          special_abilities?: string[]
          speed_type?: string
          summary?: string | null
          updated_at?: string
          us_range?: string
          venom_potency?: number
          web_builder?: boolean
          wikipedia_url?: string | null
        }
        Relationships: []
      }
      spiders: {
        Row: {
          city_key: string | null
          created_at: string | null
          damage: number
          defense: number
          eligible_until: string | null
          hit_points: number
          id: string
          image_hash: string | null
          image_url: string
          is_approved: boolean | null
          last_battled_at: string | null
          latitude: number | null
          level: number
          level_power_bonus: number
          location_accuracy_m: number | null
          location_name: string | null
          longitude: number | null
          nickname: string
          owner_id: string
          power_score: number
          rarity: Database["public"]["Enums"]["spider_rarity"]
          rng_seed: string
          share_image_url: string | null
          special_attacks: Json | null
          species: string
          speed: number
          updated_at: string | null
          venom: number
          webcraft: number
          xp: number
        }
        ComputedFields: never
        Insert: {
          city_key?: never
          created_at?: string | null
          damage: number
          defense: number
          eligible_until?: string | null
          hit_points: number
          id?: string
          image_hash?: string | null
          image_url: string
          is_approved?: boolean | null
          last_battled_at?: string | null
          latitude?: number | null
          level?: number
          level_power_bonus?: number
          location_accuracy_m?: number | null
          location_name?: string | null
          longitude?: number | null
          nickname: string
          owner_id: string
          power_score?: number
          rarity?: Database["public"]["Enums"]["spider_rarity"]
          rng_seed: string
          share_image_url?: string | null
          special_attacks?: Json | null
          species?: string
          speed: number
          updated_at?: string | null
          venom: number
          webcraft: number
          xp?: number
        }
        Update: {
          city_key?: never
          created_at?: string | null
          damage?: number
          defense?: number
          eligible_until?: string | null
          hit_points?: number
          id?: string
          image_hash?: string | null
          image_url?: string
          is_approved?: boolean | null
          last_battled_at?: string | null
          latitude?: number | null
          level?: number
          level_power_bonus?: number
          location_accuracy_m?: number | null
          location_name?: string | null
          longitude?: number | null
          nickname?: string
          owner_id?: string
          power_score?: number
          rarity?: Database["public"]["Enums"]["spider_rarity"]
          rng_seed?: string
          share_image_url?: string | null
          special_attacks?: Json | null
          species?: string
          speed?: number
          updated_at?: string | null
          venom?: number
          webcraft?: number
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "spiders_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tournament_pipeline_log: {
        Row: {
          created_at: string
          detail: Json | null
          id: string
          status: string
          step: string
          week_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: Json | null
          id?: string
          status: string
          step: string
          week_id?: string | null
        }
        Update: {
          created_at?: string
          detail?: Json | null
          id?: string
          status?: string
          step?: string
          week_id?: string | null
        }
        Relationships: []
      }
      trophies: {
        Row: {
          created_at: string
          id: string
          kind: string
          pod_id: string | null
          spider_id: string
          user_id: string
          week_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          pod_id?: string | null
          spider_id: string
          user_id: string
          week_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          pod_id?: string | null
          spider_id?: string
          user_id?: string
          week_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trophies_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "game_weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      user_badges: {
        Row: {
          awarded_at: string
          badge_id: string
          id: string
          progress: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          awarded_at?: string
          badge_id: string
          id?: string
          progress?: Json | null
          user_id: string
        }
        Update: {
          awarded_at?: string
          badge_id?: string
          id?: string
          progress?: Json | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
        ]
      }
      user_presence: {
        Row: {
          created_at: string
          id: string
          last_seen: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_seen?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_seen?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      weekly_entries: {
        Row: {
          created_at: string
          effective_power: number
          frozen_at: string | null
          id: string
          is_auto: boolean
          is_veteran: boolean
          spider_id: string
          user_id: string
          week_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          effective_power: number
          frozen_at?: string | null
          id?: string
          is_auto?: boolean
          is_veteran?: boolean
          spider_id: string
          user_id: string
          week_id: string
        }
        Update: {
          created_at?: string
          effective_power?: number
          frozen_at?: string | null
          id?: string
          is_auto?: boolean
          is_veteran?: boolean
          spider_id?: string
          user_id?: string
          week_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_entries_spider_id_fkey"
            columns: ["spider_id"]
            isOneToOne: false
            referencedRelation: "spiders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_entries_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "game_weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_rankings: {
        Row: {
          created_at: string
          id: string
          power_score: number
          rank_position: number | null
          spider_id: string
          updated_at: string
          week_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          power_score: number
          rank_position?: number | null
          spider_id: string
          updated_at?: string
          week_id: string
        }
        Update: {
          created_at?: string
          id?: string
          power_score?: number
          rank_position?: number | null
          spider_id?: string
          updated_at?: string
          week_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_rankings_spider_id_fkey"
            columns: ["spider_id"]
            isOneToOne: false
            referencedRelation: "spiders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_rankings_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_roster: {
        Row: {
          created_at: string
          id: string
          slot_number: number
          spider_id: string
          updated_at: string
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          slot_number?: number
          spider_id: string
          updated_at?: string
          user_id: string
          week_start: string
        }
        Update: {
          created_at?: string
          id?: string
          slot_number?: number
          spider_id?: string
          updated_at?: string
          user_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_roster_spider_id_fkey"
            columns: ["spider_id"]
            isOneToOne: false
            referencedRelation: "spiders"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_uploads: {
        Row: {
          created_at: string
          first_spider_id: string | null
          id: string
          second_spider_id: string | null
          third_spider_id: string | null
          updated_at: string
          upload_count: number
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          first_spider_id?: string | null
          id?: string
          second_spider_id?: string | null
          third_spider_id?: string | null
          updated_at?: string
          upload_count?: number
          user_id: string
          week_start: string
        }
        Update: {
          created_at?: string
          first_spider_id?: string | null
          id?: string
          second_spider_id?: string | null
          third_spider_id?: string | null
          updated_at?: string
          upload_count?: number
          user_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_uploads_second_spider_id_fkey"
            columns: ["second_spider_id"]
            isOneToOne: false
            referencedRelation: "spiders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_uploads_third_spider_id_fkey"
            columns: ["third_spider_id"]
            isOneToOne: false
            referencedRelation: "spiders"
            referencedColumns: ["id"]
          },
        ]
      }
      weeks: {
        Row: {
          created_at: string | null
          end_date: string
          id: string
          is_locked: boolean | null
          season_id: string
          start_date: string
          week_number: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          end_date: string
          id?: string
          is_locked?: boolean | null
          season_id: string
          start_date: string
          week_number: number
        }
        Update: {
          created_at?: string | null
          end_date?: string
          id?: string
          is_locked?: boolean | null
          season_id?: string
          start_date?: string
          week_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "weeks_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_species_bias: {
        Args: {
          in_damage: number
          in_defense: number
          in_hit_points: number
          in_speed: number
          in_venom: number
          in_webcraft: number
          species: string
        }
        Returns: {
          damage: number
          defense: number
          hit_points: number
          speed: number
          venom: number
          webcraft: number
        }[]
      }
      award_badge_by_name: {
        Args: { p_badge_name: string; p_user_id: string }
        Returns: undefined
      }
      award_badges_for_user: {
        Args: { user_id_param: string }
        Returns: undefined
      }
      award_local_legends_for_current_week: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      award_recruiter_tier: { Args: { p_user_id: string }; Returns: undefined }
      award_spider_xp: {
        Args: { p_seed?: string; p_spider_id: string; p_xp_amount: number }
        Returns: Json
      }
      calculate_spider_level: { Args: { spider_xp: number }; Returns: number }
      can_user_upload_this_week: {
        Args: { user_id_param: string }
        Returns: boolean
      }
      cancel_join_request: { Args: { p_request_id: string }; Returns: Json }
      claim_private_league_invite: { Args: { token: string }; Returns: Json }
      claim_rookie_milestone: { Args: { p_step: string }; Returns: Json }
      claim_species_for_spider: {
        Args: {
          p_common_name: string
          p_species_slug: string
          p_spider_id: string
        }
        Returns: Json
      }
      classify_rarity: {
        Args: { p_power: number }
        Returns: Database["public"]["Enums"]["spider_rarity"]
      }
      cleanup_stale_presence: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      complete_rookie_season: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      create_private_league_with_invite: {
        Args: { name: string }
        Returns: Json
      }
      current_open_game_week: {
        Args: Record<PropertyKey, never>
        Returns: {
          champion_spider_id: string | null
          created_at: string
          display_name: string | null
          id: string
          is_test: boolean
          locks_at: string
          no_cup_reason: string | null
          published_at: string | null
          starts_at: string
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "game_weeks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      gen_random_bytes: { Args: { length: number }; Returns: string }
      generate_pod_invite: {
        Args: { p_deactivate_others?: boolean; p_league_id: string }
        Returns: Json
      }
      get_city_leaderboard: {
        Args: { p_city_key: string; p_limit?: number }
        Returns: {
          image_url: string
          nickname: string
          owner_display_name: string
          owner_id: string
          power_score: number
          rank_position: number
          rarity: Database["public"]["Enums"]["spider_rarity"]
          species: string
          spider_id: string
        }[]
      }
      get_current_pt_week_end: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_current_pt_week_start: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_current_week: { Args: Record<PropertyKey, never>; Returns: string }
      get_heatmap_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          mapped_count: number
        }[]
      }
      get_most_active_pods: {
        Args: { limit_count?: number }
        Returns: {
          battle_count: number
          image_url: string
          league_id: string
          member_count: number
          name: string
          slug: string
        }[]
      }
      get_my_spider_location: {
        Args: { p_spider_id: string }
        Returns: {
          latitude: number
          location_accuracy_m: number
          location_name: string
          longitude: number
        }[]
      }
      get_private_league_invite_preview: {
        Args: { token: string }
        Returns: Json
      }
      get_private_league_standings: {
        Args: { league_id: string; timeframe?: string }
        Returns: {
          avatar_url: string
          battles: number
          display_name: string
          losses: number
          power_diff: number
          streak: number
          top_spider: Json
          user_id: string
          win_rate: number
          wins: number
        }[]
      }
      get_rarity_distribution: {
        Args: Record<PropertyKey, never>
        Returns: {
          count: number
          percentage: number
          rarity: string
        }[]
      }
      get_recent_public_skirmishes: {
        Args: { row_limit?: number }
        Returns: {
          created_at: string
          id: string
          opponent_spider_snapshot: Json
          player_spider_snapshot: Json
          winner_side: string
        }[]
      }
      get_referral_progress: { Args: { p_user_id?: string }; Returns: Json }
      get_rookie_season_progress: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_spider_skirmish_suggestion: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_spider_sightings: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          id: string
          image_url: string
          latitude: number
          longitude: number
          nickname: string
          owner_id: string
          owner_name: string
          place: string
          power_score: number
          rarity: string
          species: string
        }[]
      }
      get_spider_upload_heatmap: {
        Args: { days_back?: number }
        Returns: {
          latitude: number
          longitude: number
        }[]
      }
      get_top_spider_in_area: {
        Args: { p_lat: number; p_lng: number; p_radius_deg?: number }
        Returns: {
          area_count: number
          city_key: string
          image_url: string
          location_name: string
          nickname: string
          owner_display_name: string
          owner_id: string
          power_score: number
          rarity: Database["public"]["Enums"]["spider_rarity"]
          species: string
          spider_id: string
        }[]
      }
      get_user_rankings_all_time: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          display_name: string
          experience_points: number
          ranking_score: number
          spider_count: number
          top_spider: Json
          total_power_score: number
          user_id: string
        }[]
      }
      get_user_rankings_weekly: {
        Args: { week_id_param: string }
        Returns: {
          avatar_url: string
          display_name: string
          experience_points: number
          ranking_score: number
          spiders_acquired_in_battle: number
          top_spider: Json
          user_id: string
          week_power_score: number
          week_spider_count: number
        }[]
      }
      get_user_roster_slot_count: {
        Args: { p_user_id?: string }
        Returns: number
      }
      grant_referral_slot_bonus: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      improve_spider_after_victory: {
        Args: { winner_spider_id: string }
        Returns: Json
      }
      increment_weekly_upload: {
        Args: { spider_id_param: string; user_id_param: string }
        Returns: undefined
      }
      is_demo_user: { Args: { _user_id: string }; Returns: boolean }
      is_private_league_member: {
        Args: { _league_id: string; _user_id: string }
        Returns: boolean
      }
      is_private_league_owner: {
        Args: { _league_id: string; _user_id: string }
        Returns: boolean
      }
      list_cities_with_spiders: {
        Args: Record<PropertyKey, never>
        Returns: {
          city_key: string
          display_name: string
          spider_count: number
        }[]
      }
      list_discoverable_pods: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          has_pending_request: boolean
          id: string
          image_url: string
          is_member: boolean
          member_count: number
          name: string
          slug: string
        }[]
      }
      process_battle_turn: {
        Args: {
          p_action_payload: Json
          p_action_type: string
          p_battle_id: string
        }
        Returns: Json
      }
      qualify_referral_on_first_battle: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      recompute_rarity_thresholds: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: number
          p50: number
          p80: number
          p93: number
          p98: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "rarity_thresholds"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_referral: {
        Args: { p_inviter_id: string; p_source?: string; p_source_ref?: string }
        Returns: Json
      }
      request_to_join_pod: {
        Args: { p_league_id: string; p_message?: string }
        Returns: Json
      }
      resolve_battle_challenge: {
        Args: {
          battle_id_param: string
          challenge_id: string
          loser_user_id: string
          winner_user_id: string
        }
        Returns: Json
      }
      respond_to_join_request: {
        Args: { p_approve: boolean; p_request_id: string }
        Returns: Json
      }
      sanitize_plain_text: { Args: { t: string }; Returns: string }
      select_spider_of_the_day: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      set_my_week_entries: { Args: { p_spider_ids: string[] }; Returns: Json }
      set_my_week_veteran: { Args: { p_spider_id: string }; Returns: Json }
      start_spider_skirmish: {
        Args: { p_idempotency_key?: string; p_player_spider_id?: string }
        Returns: Json
      }
      transfer_spider_ownership: {
        Args: { new_owner_id: string; spider_id: string }
        Returns: undefined
      }
      unsubscribe_email: {
        Args: { p_kind: string; p_token: string }
        Returns: Json
      }
      update_private_league_image: {
        Args: { p_image_url: string; p_league_id: string }
        Returns: undefined
      }
      update_weekly_rankings: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      xp_for_next_level: { Args: { current_level: number }; Returns: number }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      battle_type: "SANDBOX" | "MATCHUP"
      battle_winner: "A" | "B" | "TIE"
      matchup_result: "A_WIN" | "B_WIN" | "TIE" | "NO_CONTEST"
      spider_rarity: "COMMON" | "UNCOMMON" | "RARE" | "EPIC" | "LEGENDARY"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
      battle_type: ["SANDBOX", "MATCHUP"],
      battle_winner: ["A", "B", "TIE"],
      matchup_result: ["A_WIN", "B_WIN", "TIE", "NO_CONTEST"],
      spider_rarity: ["COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY"],
    },
  },
} as const
