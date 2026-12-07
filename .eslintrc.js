module.exports = {
  root: true,
  env: {
    es2021: true,
    browser: true,
  },
  extends: [
    "eslint:recommended",
    "plugin:vue/vue3-essential",
    "plugin:vue/vue3-recommended",
    "plugin:vue/vue3-strongly-recommended",
    "prettier",
  ],
  rules: {
    "no-console": process.env.NODE_ENV === "production" ? "warn" : "off",
    "no-debugger": process.env.NODE_ENV === "production" ? "warn" : "off",
    "vue/multi-word-component-names": "off",
    "vue/v-on-event-hyphenation": "off",
    "vue/no-v-html": "off",
    "no-unused-vars": "off",
    "vue/prop-name-casing": "off",
    // inherited components mutate props in place; reported as warnings only
    "vue/no-mutating-props": "warn",
  },
  // table-driven overrides: rules that the pinned parser version cannot apply
  // to the inherited components (kept on for new code where possible)
  overrides: [
    {
      files: [
        "src/components/FolderView/BreadCrumbNav.vue",
        "src/components/Stats/ChartItem.vue",
        "src/components/Stats/ChartItemNumberOne.vue",
        "src/components/modals/EditArtist.vue",
        "src/components/modals/updatePlaylist.vue",
        "src/components/modals/CrudPage.vue",
      ],
      rules: { "vue/no-dupe-keys": "off" },
    },
    {
      files: ["src/components/modals/settings/custom/Accounts.vue"],
      rules: { "vue/require-v-for-key": "off" },
    },
  ],
  parser: "vue-eslint-parser",
  parserOptions: {
    // CrudPage.vue makes the pinned vue-eslint-parser crash (see
    // .eslintignore): it is excluded there
    parser: "@typescript-eslint/parser",
    sourceType: "module",
    ecmaVersion: "latest",
  },
  globals: {
    // compiler macros provided by vue (script setup)
    defineProps: "readonly",
    defineEmits: "readonly",
    defineExpose: "readonly",
    defineModel: "readonly",
    defineOptions: "readonly",
    defineSlots: "readonly",
    withDefaults: "readonly",
  },
};
