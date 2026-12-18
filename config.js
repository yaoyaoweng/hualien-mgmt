/* 雲端連線設定（Supabase）
   兩個值都留空 → 本機試用模式（資料只存在這台裝置）。
   填入後 → 雲端多人版（帳號登入、權限由資料庫控管）。
   supabaseKey 請填「Publishable key」（sb_publishable_ 開頭；舊專案的 anon public key 也可以）。
   這把金鑰本來就設計成可以公開，所有資料都受資料庫權限規則保護。
   絕對不要把 Secret key 或 service_role key 放進這個檔案。 */
window.HL_CONFIG = {
  supabaseUrl: '',
  supabaseKey: ''
};
