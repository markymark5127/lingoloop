export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: { Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json }; Returns: Json };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      ai_lookup_cache: {
        Row: {
          created_at: string;
          hits: number;
          language: string;
          lemma: string;
          native_language: string;
          part_of_speech: string;
          reading: string | null;
          translation: string;
          word: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          hits?: number;
          language?: string;
          lemma: string;
          native_language: string;
          part_of_speech?: string;
          reading?: string | null;
          translation: string;
          word: string;
        };
        Update: {
          created_at?: string;
          hits?: number;
          language?: string;
          lemma?: string;
          native_language?: string;
          part_of_speech?: string;
          reading?: string | null;
          translation?: string;
          word?: string;
        };
        Relationships: [];
      };
      content_items: {
        Row: {
          body: NonNullable<Json>;
          cefr: string;
          created_at: string;
          created_by: string | null;
          genre: string;
          id: string;
          is_public: boolean;
          kind: string;
          language: string;
          series: string | null;
          series_order: number | null;
          source: string;
          status: string;
          summary: string | null;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          body: NonNullable<Json>;
          cefr?: string;
          created_at?: string;
          created_by?: string | null;
          genre: string;
          id?: string;
          is_public?: boolean;
          kind: string;
          language?: string;
          series?: string | null;
          series_order?: number | null;
          source?: string;
          status?: string;
          summary?: string | null;
          title: string;
        };
        Update: {
          body?: NonNullable<Json>;
          cefr?: string;
          created_at?: string;
          created_by?: string | null;
          genre?: string;
          id?: string;
          is_public?: boolean;
          kind?: string;
          language?: string;
          series?: string | null;
          series_order?: number | null;
          source?: string;
          status?: string;
          summary?: string | null;
          title?: string;
        };
        Relationships: [];
      };
      content_progress: {
        Row: {
          bookmarked: boolean;
          completed: boolean;
          content_id: string;
          liked: boolean;
          position: number;
          quiz_correct: number;
          quiz_total: number;
          skipped: boolean;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          bookmarked?: boolean;
          completed?: boolean;
          content_id: string;
          liked?: boolean;
          position?: number;
          quiz_correct?: number;
          quiz_total?: number;
          skipped?: boolean;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          bookmarked?: boolean;
          completed?: boolean;
          content_id?: string;
          liked?: boolean;
          position?: number;
          quiz_correct?: number;
          quiz_total?: number;
          skipped?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "content_progress_content_id_fkey";
            columns: ["content_id"];
            isOneToOne: false;
            referencedRelation: "content_items";
            referencedColumns: ["id"];
          },
        ];
      };
      content_vocabulary: {
        Row: {
          content_id: string;
          role: string;
          vocab_id: string;
        };
        ComputedFields: never;
        Insert: {
          content_id: string;
          role?: string;
          vocab_id: string;
        };
        Update: {
          content_id?: string;
          role?: string;
          vocab_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "content_vocabulary_content_id_fkey";
            columns: ["content_id"];
            isOneToOne: false;
            referencedRelation: "content_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "content_vocabulary_vocab_id_fkey";
            columns: ["vocab_id"];
            isOneToOne: false;
            referencedRelation: "vocabulary_items";
            referencedColumns: ["id"];
          },
        ];
      };
      conversation_messages: {
        Row: {
          content: string;
          created_at: string;
          feedback: Json | null;
          id: string;
          reading: string | null;
          role: string;
          session_id: string;
          translation: string | null;
          user_id: string;
          via_voice: boolean;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string;
          feedback?: Json | null;
          id?: string;
          reading?: string | null;
          role: string;
          session_id: string;
          translation?: string | null;
          user_id: string;
          via_voice?: boolean;
        };
        Update: {
          content?: string;
          created_at?: string;
          feedback?: Json | null;
          id?: string;
          reading?: string | null;
          role?: string;
          session_id?: string;
          translation?: string | null;
          user_id?: string;
          via_voice?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "conversation_messages_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "conversation_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      conversation_sessions: {
        Row: {
          character_name: string;
          created_at: string;
          id: string;
          language: string;
          level: string;
          scenario: string;
          status: string;
          summary: Json | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          character_name: string;
          created_at?: string;
          id?: string;
          language?: string;
          level: string;
          scenario: string;
          status?: string;
          summary?: Json | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          character_name?: string;
          created_at?: string;
          id?: string;
          language?: string;
          level?: string;
          scenario?: string;
          status?: string;
          summary?: Json | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      game_attempts: {
        Row: {
          correct: boolean;
          created_at: string;
          game_id: string;
          id: string;
          response: NonNullable<Json>;
          time_ms: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          correct: boolean;
          created_at?: string;
          game_id: string;
          id?: string;
          response: NonNullable<Json>;
          time_ms?: number | null;
          user_id: string;
        };
        Update: {
          correct?: boolean;
          created_at?: string;
          game_id?: string;
          id?: string;
          response?: NonNullable<Json>;
          time_ms?: number | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "game_attempts_game_id_fkey";
            columns: ["game_id"];
            isOneToOne: false;
            referencedRelation: "game_instances";
            referencedColumns: ["id"];
          },
        ];
      };
      game_instances: {
        Row: {
          answer: NonNullable<Json>;
          answered_at: string | null;
          created_at: string;
          difficulty: number;
          game_type: string;
          id: string;
          payload: NonNullable<Json>;
          source: string;
          user_id: string;
          vocab_ids: string[];
        };
        ComputedFields: never;
        Insert: {
          answer: NonNullable<Json>;
          answered_at?: string | null;
          created_at?: string;
          difficulty?: number;
          game_type: string;
          id?: string;
          payload: NonNullable<Json>;
          source?: string;
          user_id: string;
          vocab_ids?: string[];
        };
        Update: {
          answer?: NonNullable<Json>;
          answered_at?: string | null;
          created_at?: string;
          difficulty?: number;
          game_type?: string;
          id?: string;
          payload?: NonNullable<Json>;
          source?: string;
          user_id?: string;
          vocab_ids?: string[];
        };
        Relationships: [];
      };
      generation_jobs: {
        Row: {
          attempts: number;
          content_id: string | null;
          created_at: string;
          error: string | null;
          finished_at: string | null;
          id: string;
          input: NonNullable<Json>;
          kind: string;
          progress: number;
          started_at: string | null;
          status: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          content_id?: string | null;
          created_at?: string;
          error?: string | null;
          finished_at?: string | null;
          id?: string;
          input?: NonNullable<Json>;
          kind: string;
          progress?: number;
          started_at?: string | null;
          status?: string;
          user_id?: string | null;
        };
        Update: {
          attempts?: number;
          content_id?: string | null;
          created_at?: string;
          error?: string | null;
          finished_at?: string | null;
          id?: string;
          input?: NonNullable<Json>;
          kind?: string;
          progress?: number;
          started_at?: string | null;
          status?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "generation_jobs_content_id_fkey";
            columns: ["content_id"];
            isOneToOne: false;
            referencedRelation: "content_items";
            referencedColumns: ["id"];
          },
        ];
      };
      learning_events: {
        Row: {
          activity: string;
          content_id: string | null;
          correct: boolean | null;
          created_at: string;
          event_type: string;
          id: number;
          meta: NonNullable<Json>;
          seconds: number;
          skill: string | null;
          user_id: string;
          vocab_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          activity: string;
          content_id?: string | null;
          correct?: boolean | null;
          created_at?: string;
          event_type: string;
          id?: never;
          meta?: NonNullable<Json>;
          seconds?: number;
          skill?: string | null;
          user_id: string;
          vocab_id?: string | null;
        };
        Update: {
          activity?: string;
          content_id?: string | null;
          correct?: boolean | null;
          created_at?: string;
          event_type?: string;
          id?: never;
          meta?: NonNullable<Json>;
          seconds?: number;
          skill?: string | null;
          user_id?: string;
          vocab_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "learning_events_content_id_fkey";
            columns: ["content_id"];
            isOneToOne: false;
            referencedRelation: "content_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "learning_events_vocab_id_fkey";
            columns: ["vocab_id"];
            isOneToOne: false;
            referencedRelation: "vocabulary_items";
            referencedColumns: ["id"];
          },
        ];
      };
      learning_profiles: {
        Row: {
          created_at: string;
          daily_goal_minutes: number;
          interests: string[];
          level: string;
          levels: NonNullable<Json>;
          native_language: string;
          onboarded: boolean;
          show_translations: boolean;
          target_language: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          daily_goal_minutes?: number;
          interests?: string[];
          level?: string;
          levels?: NonNullable<Json>;
          native_language?: string;
          onboarded?: boolean;
          show_translations?: boolean;
          target_language?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          daily_goal_minutes?: number;
          interests?: string[];
          level?: string;
          levels?: NonNullable<Json>;
          native_language?: string;
          onboarded?: boolean;
          show_translations?: boolean;
          target_language?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      media_assets: {
        Row: {
          content_id: string;
          created_at: string;
          duration_ms: number | null;
          id: string;
          kind: string;
          meta: NonNullable<Json>;
          mime_type: string | null;
          public_url: string | null;
          storage_path: string;
        };
        ComputedFields: never;
        Insert: {
          content_id: string;
          created_at?: string;
          duration_ms?: number | null;
          id?: string;
          kind: string;
          meta?: NonNullable<Json>;
          mime_type?: string | null;
          public_url?: string | null;
          storage_path: string;
        };
        Update: {
          content_id?: string;
          created_at?: string;
          duration_ms?: number | null;
          id?: string;
          kind?: string;
          meta?: NonNullable<Json>;
          mime_type?: string | null;
          public_url?: string | null;
          storage_path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "media_assets_content_id_fkey";
            columns: ["content_id"];
            isOneToOne: false;
            referencedRelation: "content_items";
            referencedColumns: ["id"];
          },
        ];
      };
      pitch_accents: {
        Row: {
          accents: number[];
          reading: string;
          word: string;
        };
        ComputedFields: never;
        Insert: {
          accents: number[];
          reading: string;
          word: string;
        };
        Update: {
          accents?: number[];
          reading?: string;
          word?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string | null;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name?: string | null;
          id: string;
        };
        Update: {
          created_at?: string;
          display_name?: string | null;
          id?: string;
        };
        Relationships: [];
      };
      tts_cache: {
        Row: {
          bytes: number;
          created_at: string;
          hash: string;
          hits: number;
          last_hit_at: string | null;
          storage_path: string;
          text: string;
          voice: string;
        };
        ComputedFields: never;
        Insert: {
          bytes?: number;
          created_at?: string;
          hash: string;
          hits?: number;
          last_hit_at?: string | null;
          storage_path: string;
          text: string;
          voice: string;
        };
        Update: {
          bytes?: number;
          created_at?: string;
          hash?: string;
          hits?: number;
          last_hit_at?: string | null;
          storage_path?: string;
          text?: string;
          voice?: string;
        };
        Relationships: [];
      };
      user_vocabulary: {
        Row: {
          correct_count: number;
          created_at: string;
          due_at: string | null;
          ease: number;
          exposures: number;
          incorrect_count: number;
          interval_days: number;
          last_reviewed_at: string | null;
          last_seen_at: string | null;
          listening: number;
          production: number;
          recognition: number;
          repetitions: number;
          saved: boolean;
          user_id: string;
          vocab_id: string;
        };
        ComputedFields: never;
        Insert: {
          correct_count?: number;
          created_at?: string;
          due_at?: string | null;
          ease?: number;
          exposures?: number;
          incorrect_count?: number;
          interval_days?: number;
          last_reviewed_at?: string | null;
          last_seen_at?: string | null;
          listening?: number;
          production?: number;
          recognition?: number;
          repetitions?: number;
          saved?: boolean;
          user_id: string;
          vocab_id: string;
        };
        Update: {
          correct_count?: number;
          created_at?: string;
          due_at?: string | null;
          ease?: number;
          exposures?: number;
          incorrect_count?: number;
          interval_days?: number;
          last_reviewed_at?: string | null;
          last_seen_at?: string | null;
          listening?: number;
          production?: number;
          recognition?: number;
          repetitions?: number;
          saved?: boolean;
          user_id?: string;
          vocab_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_vocabulary_vocab_id_fkey";
            columns: ["vocab_id"];
            isOneToOne: false;
            referencedRelation: "vocabulary_items";
            referencedColumns: ["id"];
          },
        ];
      };
      vocabulary_items: {
        Row: {
          article: string | null;
          cefr: string;
          created_at: string;
          emoji: string | null;
          example: string | null;
          example_reading: string | null;
          example_translation: string | null;
          example_translation_ja: string | null;
          forms: string[];
          id: string;
          language: string;
          lemma: string;
          part_of_speech: string;
          pitch_accent: number | null;
          reading: string | null;
          translation: string;
          translation_ja: string | null;
        };
        ComputedFields: never;
        Insert: {
          article?: string | null;
          cefr?: string;
          created_at?: string;
          emoji?: string | null;
          example?: string | null;
          example_reading?: string | null;
          example_translation?: string | null;
          example_translation_ja?: string | null;
          forms?: string[];
          id?: string;
          language?: string;
          lemma: string;
          part_of_speech?: string;
          pitch_accent?: number | null;
          reading?: string | null;
          translation: string;
          translation_ja?: string | null;
        };
        Update: {
          article?: string | null;
          cefr?: string;
          created_at?: string;
          emoji?: string | null;
          example?: string | null;
          example_reading?: string | null;
          example_translation?: string | null;
          example_translation_ja?: string | null;
          forms?: string[];
          id?: string;
          language?: string;
          lemma?: string;
          part_of_speech?: string;
          pitch_accent?: number | null;
          reading?: string | null;
          translation?: string;
          translation_ja?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      claim_generation_job: {
        Args: Record<PropertyKey, never>;
        Returns: {
          attempts: number;
          content_id: string | null;
          created_at: string;
          error: string | null;
          finished_at: string | null;
          id: string;
          input: NonNullable<Json>;
          kind: string;
          progress: number;
          started_at: string | null;
          status: string;
          user_id: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "generation_jobs";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
