export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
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
      asignaturas: {
        Row: {
          codigo: string | null;
          creado_en: string;
          estructura: NonNullable<Json>;
          id: string;
          nombre: string;
          plantilla_origen: string | null;
          posicion: number;
          repite_de: string | null;
          semestre_id: string;
          usuario_id: string;
          version: number;
          version_origen: number | null;
        };
        ComputedFields: never;
        Insert: {
          codigo?: string | null;
          creado_en?: string;
          estructura: NonNullable<Json>;
          id?: string;
          nombre: string;
          plantilla_origen?: string | null;
          posicion?: number;
          repite_de?: string | null;
          semestre_id: string;
          usuario_id?: string;
          version?: number;
          version_origen?: number | null;
        };
        Update: {
          codigo?: string | null;
          creado_en?: string;
          estructura?: NonNullable<Json>;
          id?: string;
          nombre?: string;
          plantilla_origen?: string | null;
          posicion?: number;
          repite_de?: string | null;
          semestre_id?: string;
          usuario_id?: string;
          version?: number;
          version_origen?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "asignaturas_plantilla_origen_fkey";
            columns: ["plantilla_origen"];
            isOneToOne: false;
            referencedRelation: "plantillas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "asignaturas_repite_de_fkey";
            columns: ["repite_de"];
            isOneToOne: false;
            referencedRelation: "asignaturas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "asignaturas_semestre_id_fkey";
            columns: ["semestre_id"];
            isOneToOne: false;
            referencedRelation: "semestres";
            referencedColumns: ["id"];
          },
        ];
      };
      asignaturas_catalogo: {
        Row: {
          busqueda: string;
          codigo: string | null;
          creado_en: string;
          creado_por: string | null;
          grado_id: string;
          id: string;
          nombre: string;
          verificada: boolean;
        };
        ComputedFields: never;
        Insert: {
          busqueda?: never;
          codigo?: string | null;
          creado_en?: string;
          creado_por?: string | null;
          grado_id: string;
          id?: string;
          nombre: string;
          verificada?: boolean;
        };
        Update: {
          busqueda?: never;
          codigo?: string | null;
          creado_en?: string;
          creado_por?: string | null;
          grado_id?: string;
          id?: string;
          nombre?: string;
          verificada?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "asignaturas_catalogo_grado_id_fkey";
            columns: ["grado_id"];
            isOneToOne: false;
            referencedRelation: "grados";
            referencedColumns: ["id"];
          },
        ];
      };
      carreras: {
        Row: {
          creado_en: string;
          id: string;
          nombre: string;
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          creado_en?: string;
          id?: string;
          nombre: string;
          usuario_id?: string;
        };
        Update: {
          creado_en?: string;
          id?: string;
          nombre?: string;
          usuario_id?: string;
        };
        Relationships: [];
      };
      cuentas_borradas: {
        Row: {
          borrada_en: string;
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          borrada_en?: string;
          usuario_id: string;
        };
        Update: {
          borrada_en?: string;
          usuario_id?: string;
        };
        Relationships: [];
      };
      grados: {
        Row: {
          busqueda: string;
          codigos_ruct: string[];
          creado_en: string;
          creado_por: string | null;
          id: string;
          nombre: string;
          universidad_id: string;
          verificado: boolean;
        };
        ComputedFields: never;
        Insert: {
          busqueda?: never;
          codigos_ruct?: string[];
          creado_en?: string;
          creado_por?: string | null;
          id?: string;
          nombre: string;
          universidad_id: string;
          verificado?: boolean;
        };
        Update: {
          busqueda?: never;
          codigos_ruct?: string[];
          creado_en?: string;
          creado_por?: string | null;
          id?: string;
          nombre?: string;
          universidad_id?: string;
          verificado?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "grados_universidad_id_fkey";
            columns: ["universidad_id"];
            isOneToOne: false;
            referencedRelation: "universidades";
            referencedColumns: ["id"];
          },
        ];
      };
      moderadores: {
        Row: {
          creado_en: string;
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          creado_en?: string;
          usuario_id: string;
        };
        Update: {
          creado_en?: string;
          usuario_id?: string;
        };
        Relationships: [];
      };
      perfiles: {
        Row: {
          alias: string;
          creado_en: string;
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          alias: string;
          creado_en?: string;
          usuario_id?: string;
        };
        Update: {
          alias?: string;
          creado_en?: string;
          usuario_id?: string;
        };
        Relationships: [];
      };
      plantillas: {
        Row: {
          asignatura_catalogo_id: string;
          asignatura_id: string | null;
          autor: string | null;
          creado_en: string;
          curso_academico: string | null;
          id: string;
          moderada_en: string | null;
          retirada_en: string | null;
          usos: number;
        };
        ComputedFields: never;
        Insert: {
          asignatura_catalogo_id: string;
          asignatura_id?: string | null;
          autor?: string | null;
          creado_en?: string;
          curso_academico?: string | null;
          id?: string;
          moderada_en?: string | null;
          retirada_en?: string | null;
          usos?: number;
        };
        Update: {
          asignatura_catalogo_id?: string;
          asignatura_id?: string | null;
          autor?: string | null;
          creado_en?: string;
          curso_academico?: string | null;
          id?: string;
          moderada_en?: string | null;
          retirada_en?: string | null;
          usos?: number;
        };
        Relationships: [
          {
            foreignKeyName: "plantillas_asignatura_catalogo_id_fkey";
            columns: ["asignatura_catalogo_id"];
            isOneToOne: false;
            referencedRelation: "asignaturas_catalogo";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "plantillas_asignatura_id_fkey";
            columns: ["asignatura_id"];
            isOneToOne: false;
            referencedRelation: "asignaturas";
            referencedColumns: ["id"];
          },
        ];
      };
      propuestas: {
        Row: {
          creado_en: string;
          estado: string;
          estructura: NonNullable<Json>;
          id: string;
          mensaje: string | null;
          plantilla_id: string;
          usuario_id: string;
          version_base: number;
          version_publicada: number | null;
        };
        ComputedFields: never;
        Insert: {
          creado_en?: string;
          estado?: string;
          estructura: NonNullable<Json>;
          id?: string;
          mensaje?: string | null;
          plantilla_id: string;
          usuario_id: string;
          version_base: number;
          version_publicada?: number | null;
        };
        Update: {
          creado_en?: string;
          estado?: string;
          estructura?: NonNullable<Json>;
          id?: string;
          mensaje?: string | null;
          plantilla_id?: string;
          usuario_id?: string;
          version_base?: number;
          version_publicada?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "propuestas_plantilla_id_fkey";
            columns: ["plantilla_id"];
            isOneToOne: false;
            referencedRelation: "plantillas";
            referencedColumns: ["id"];
          },
        ];
      };
      reportes: {
        Row: {
          creado_en: string;
          detalle: string | null;
          id: string;
          motivo: string;
          plantilla_id: string;
          resuelto_en: string | null;
          usuario_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          creado_en?: string;
          detalle?: string | null;
          id?: string;
          motivo: string;
          plantilla_id: string;
          resuelto_en?: string | null;
          usuario_id?: string | null;
        };
        Update: {
          creado_en?: string;
          detalle?: string | null;
          id?: string;
          motivo?: string;
          plantilla_id?: string;
          resuelto_en?: string | null;
          usuario_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "reportes_plantilla_id_fkey";
            columns: ["plantilla_id"];
            isOneToOne: false;
            referencedRelation: "plantillas";
            referencedColumns: ["id"];
          },
        ];
      };
      semestres: {
        Row: {
          carrera_id: string;
          creado_en: string;
          curso_academico: string | null;
          id: string;
          nombre: string;
          posicion: number;
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          carrera_id: string;
          creado_en?: string;
          curso_academico?: string | null;
          id?: string;
          nombre: string;
          posicion?: number;
          usuario_id?: string;
        };
        Update: {
          carrera_id?: string;
          creado_en?: string;
          curso_academico?: string | null;
          id?: string;
          nombre?: string;
          posicion?: number;
          usuario_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "semestres_carrera_id_fkey";
            columns: ["carrera_id"];
            isOneToOne: false;
            referencedRelation: "carreras";
            referencedColumns: ["id"];
          },
        ];
      };
      traspasos: {
        Row: {
          anonimo: string;
          creado_en: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          anonimo?: string;
          creado_en?: string;
          id?: string;
        };
        Update: {
          anonimo?: string;
          creado_en?: string;
          id?: string;
        };
        Relationships: [];
      };
      universidades: {
        Row: {
          busqueda: string;
          codigo_ruct: string | null;
          creado_en: string;
          creado_por: string | null;
          id: string;
          nombre: string;
          siglas: string[];
          verificada: boolean;
        };
        ComputedFields: never;
        Insert: {
          busqueda?: never;
          codigo_ruct?: string | null;
          creado_en?: string;
          creado_por?: string | null;
          id?: string;
          nombre: string;
          siglas?: string[];
          verificada?: boolean;
        };
        Update: {
          busqueda?: never;
          codigo_ruct?: string | null;
          creado_en?: string;
          creado_por?: string | null;
          id?: string;
          nombre?: string;
          siglas?: string[];
          verificada?: boolean;
        };
        Relationships: [];
      };
      versiones_plantilla: {
        Row: {
          creado_en: string;
          estructura: NonNullable<Json>;
          numero: number;
          plantilla_id: string;
        };
        ComputedFields: never;
        Insert: {
          creado_en?: string;
          estructura: NonNullable<Json>;
          numero: number;
          plantilla_id: string;
        };
        Update: {
          creado_en?: string;
          estructura?: NonNullable<Json>;
          numero?: number;
          plantilla_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "versiones_plantilla_plantilla_id_fkey";
            columns: ["plantilla_id"];
            isOneToOne: false;
            referencedRelation: "plantillas";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      anonimo_de_traspaso: { Args: { p_traspaso: string }; Returns: string };
      asignaturas_parecidas: {
        Args: { codigo?: string; grado: string; texto: string };
        Returns: {
          codigo_asignatura: string;
          id: string;
          nombre: string;
          verificada: boolean;
        }[];
      };
      borrar_anonimas_inactivas: { Args: { dias?: number }; Returns: number };
      borrar_mi_cuenta: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      buscar_grados: {
        Args: { texto: string };
        Returns: {
          id: string;
          nombre: string;
          universidad: string;
          verificada: boolean;
        }[];
      };
      buscar_plantillas: {
        Args: { texto: string };
        Returns: {
          alias: string;
          asignatura: string;
          codigo: string;
          curso_academico: string;
          grado: string;
          id: string;
          universidad: string;
          usos: number;
        }[];
      };
      buscar_universidades: {
        Args: { texto: string };
        Returns: {
          id: string;
          nombre: string;
          verificada: boolean;
        }[];
      };
      comprobar_que_publica: {
        Args: { p_asignatura: string };
        Returns: undefined;
      };
      copiar_plantilla: {
        Args: { p_plantilla: string; p_semestre: string; p_version: number };
        Returns: string;
      };
      copias_proponibles: {
        Args: { p_semestre: string };
        Returns: {
          alias: string;
          asignatura_id: string;
        }[];
      };
      cuenta_limpiada: { Args: { p_usuario: string }; Returns: undefined };
      cuentas_por_limpiar: {
        Args: Record<PropertyKey, never>;
        Returns: {
          borrada_en: string;
          usuario_id: string;
        }[];
      };
      demasiado_profunda: { Args: { p_estructura: Json }; Returns: boolean };
      descartar_reportes: {
        Args: { p_reportes: string[] };
        Returns: undefined;
      };
      es_cuenta_real: { Args: Record<PropertyKey, never>; Returns: boolean };
      es_mi_asignatura: { Args: { asignatura: string }; Returns: boolean };
      es_mi_carrera: { Args: { carrera: string }; Returns: boolean };
      es_mi_semestre: { Args: { semestre: string }; Returns: boolean };
      es_moderador: { Args: Record<PropertyKey, never>; Returns: boolean };
      exportar_mis_datos: { Args: Record<PropertyKey, never>; Returns: Json };
      grados_parecidos: {
        Args: { texto: string; universidad: string };
        Returns: {
          id: string;
          nombre: string;
          verificada: boolean;
        }[];
      };
      mis_propuestas: {
        Args: Record<PropertyKey, never>;
        Returns: {
          alias: string;
          asignatura: string;
          estado: string;
          id: string;
          recibida: boolean;
        }[];
      };
      moderar_plantilla: {
        Args: { p_plantilla: string; p_retirar: boolean };
        Returns: undefined;
      };
      normalizar_texto: { Args: { texto: string }; Returns: string };
      obtener_plantilla: {
        Args: { p_id: string };
        Returns: {
          alias: string;
          asignatura: string;
          codigo: string;
          curso_academico: string;
          estructura: Json;
          grado: string;
          grado_id: string;
          id: string;
          publicada_en: string;
          retirada: boolean;
          universidad: string;
          version: number;
        }[];
      };
      obtener_propuesta: {
        Args: { p_id: string };
        Returns: {
          alias: string;
          asignatura: string;
          estado: string;
          estructura: Json;
          estructura_comparada: Json;
          grado: string;
          id: string;
          mensaje: string;
          plantilla_id: string;
          soy_autor: boolean;
          universidad: string;
          version_base: number;
          version_comparada: number;
          version_publicada: number;
        }[];
      };
      palabras_busqueda: { Args: { texto: string }; Returns: string[] };
      plantillas_para_moderar: {
        Args: Record<PropertyKey, never>;
        Returns: {
          alias: string;
          asignatura: string;
          curso_academico: string;
          grado: string;
          id: string;
          moderada: boolean;
          reportes: Json;
          universidad: string;
        }[];
      };
      proponer_cambios: {
        Args: { p_asignatura: string; p_estructura: Json; p_mensaje?: string };
        Returns: string;
      };
      publicar_plantilla: {
        Args: {
          p_asignatura?: string;
          p_asignatura_catalogo: string;
          p_curso: string;
          p_estructura: Json;
        };
        Returns: string;
      };
      publicar_version: {
        Args: {
          p_asignatura?: string;
          p_estructura: Json;
          p_plantilla: string;
        };
        Returns: number;
      };
      puede_crear_en_catalogo: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      rechazar_entrada: {
        Args: { p_id: string; p_tipo: string };
        Returns: undefined;
      };
      reportar_plantilla: {
        Args: { p_detalle?: string; p_motivo: string; p_plantilla: string };
        Returns: undefined;
      };
      resolver_propuesta: {
        Args: { p_aceptar: boolean; p_id: string; p_version: number };
        Returns: number;
      };
      resolver_traspaso: {
        Args: { p_traer: boolean; p_traspaso: string };
        Returns: undefined;
      };
      retirar_propuesta: { Args: { p_id: string }; Returns: undefined };
      semestres_de_traspaso: { Args: { p_traspaso: string }; Returns: number };
      texto_comparable: { Args: { texto: string }; Returns: string };
      universidades_parecidas: {
        Args: { texto: string };
        Returns: {
          id: string;
          nombre: string;
          verificada: boolean;
        }[];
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

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
