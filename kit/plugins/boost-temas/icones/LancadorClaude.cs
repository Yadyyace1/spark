// Spark: dá ao app do Claude no Windows o ícone escolhido pela pessoa.
//
// O app do Claude vem da loja (MSIX) e o ícone dele não pode ser trocado por fora. O que dá para trocar é a
// identidade das JANELAS: este programa marca cada janela do Claude com o ícone escolhido (propriedades
// System.AppUserModel.*, as que a barra de tarefas lê) e cuida de um atalho na Área de Trabalho.
// Nada do app do Claude é modificado, e "--voltar" desfaz tudo.
//
// É compilado no computador da pessoa pelo icone.ps1 (csc do .NET Framework, que já vem no Windows) e fica
// em ~/.spark/icone/Claude.exe, ao lado de escolha.txt (1ª linha: id; 2ª: o caminho do .ico).
//
//   Claude.exe             abre o Claude e mantém o ícone enquanto ele estiver aberto (é o alvo do atalho)
//   Claude.exe --aplicar   aplica a escolha nas janelas abertas e nos atalhos; grava resultado.txt
//   Claude.exe --voltar    devolve o ícone original e apaga o atalho; grava resultado.txt
//   Claude.exe --vigiar    se ninguém está mantendo o ícone, começa a manter e já devolve o comando
//                          (o boost-temas chama isto quando uma conversa começa)
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Management;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;
using System.Threading;

static class LancadorClaude
{
    const string Nome = "Claude";
    const string Trava = @"Local\Spark-Icone-Claude";
    static readonly string Exe = Process.GetCurrentProcess().MainModule.FileName;
    static readonly string Pasta = Path.GetDirectoryName(Exe);

    [STAThread]
    static int Main(string[] args)
    {
        string modo = args.Length > 0 ? args[0] : "";
        if (modo == "--aplicar" || modo == "--voltar")
        {
            string r;
            try { r = modo == "--aplicar" ? Aplicar() : Voltar(); }
            catch (Exception e) { r = "erro|" + e.Message; }
            File.WriteAllText(Path.Combine(Pasta, "resultado.txt"), r, new UTF8Encoding(false));
            if (!r.StartsWith("erro")) InsistirNosFixados();
            if (modo == "--voltar" || r.StartsWith("erro")) return r.StartsWith("erro") ? 1 : 0;
        }
        else if (modo == "--vigiar")
        {
            Mutex outro;
            if (Mutex.TryOpenExisting(Trava, out outro)) { outro.Dispose(); return 0; }
            ProcessStartInfo psi = new ProcessStartInfo(Exe, "--vigia");
            psi.UseShellExecute = true; // não herda a saída de quem chamou
            psi.WorkingDirectory = Pasta;
            Process.Start(psi);
            return 0;
        }
        else if (modo == "") Abrir();
        // Um vigia por vez: se já há um, ele lê a escolha nova sozinho.
        bool primeiro;
        using (Mutex m = new Mutex(true, Trava, out primeiro))
        {
            if (primeiro) Vigiar();
        }
        return 0;
    }

    // ---------- escolha ----------

    static string IconeEscolhido()
    {
        try
        {
            string[] l = File.ReadAllLines(Path.Combine(Pasta, "escolha.txt"), Encoding.UTF8);
            return l.Length > 1 && l[0] != "original" && File.Exists(l[1]) ? l[1] : null;
        }
        catch { return null; }
    }

    static string Aplicar()
    {
        string ico = IconeEscolhido();
        if (ico == null) return "erro|nenhum ícone escolhido";
        string id = Identidade(ico);
        string atalho = Atalho(ico, id);
        int fixados = Fixados(ico);
        int janelas = 0;
        foreach (IntPtr h in Janelas()) if (Marcar(h, ico, id)) janelas++;
        AvisarWindows(atalho);
        return "ok|janelas=" + janelas + "|fixados=" + fixados + "|atalho=" + atalho;
    }

    // A barra de tarefas guarda o ícone de cada grupo enquanto ele existir. Por isso cada ícone tem a sua
    // identidade: trocar o ícone cria um grupo novo, já com o desenho certo. A exceção é quando a pessoa fixou
    // o Claude do Spark na barra: a janela precisa continuar no grupo do fixado, e quem muda é o ícone dele.
    static string Identidade(string ico)
    {
        foreach (string p in AtalhosFixados())
        {
            string id = IdentidadeDo(p);
            if (!string.IsNullOrEmpty(id)) return id;
        }
        return "Spark.Claude." + Path.GetFileNameWithoutExtension(ico);
    }

    static string Voltar()
    {
        int janelas = 0;
        foreach (IntPtr h in Janelas()) if (Desmarcar(h)) janelas++;
        string area = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
        foreach (string f in new string[] { Nome + ".lnk", Nome + " (Spark).lnk" })
        {
            string p = Path.Combine(area, f);
            if (ENosso(p)) File.Delete(p);
        }
        int fixados = Fixados(IconeOriginal());
        AvisarWindows(area);
        return "ok|janelas=" + janelas + "|fixados=" + fixados;
    }

    // ---------- abrir e manter ----------

    static void Abrir()
    {
        string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        ProcessStartInfo psi = new ProcessStartInfo();
        psi.UseShellExecute = false;
        psi.WorkingDirectory = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        foreach (string c in new string[] { @"Microsoft\WindowsApps\claude-desktop.exe", @"AnthropicClaude\claude.exe" })
        {
            psi.FileName = Path.Combine(local, c);
            try { Process.Start(psi); return; } catch { }
        }
        psi.UseShellExecute = true;
        psi.FileName = "claude://";
        try { Process.Start(psi); } catch { }
    }

    static void Vigiar()
    {
        HashSet<IntPtr> marcadas = new HashSet<IntPtr>();
        string atual = IconeEscolhido();
        if (atual == null) return;
        string id = Identidade(atual);
        Stopwatch relogio = Stopwatch.StartNew();
        int semJanela = 0;
        while (true)
        {
            string ico = IconeEscolhido();
            if (ico == null) { Thread.Sleep(400); ico = IconeEscolhido(); } // o arquivo podia estar sendo gravado
            if (ico == null) return; // voltou ao original
            List<IntPtr> agora = Janelas();
            semJanela = agora.Count == 0 ? semJanela + 1 : 0;
            if (semJanela > 60) return; // ~1 minuto sem o Claude aberto
            // Ícone trocado com o vigia no ar: quem chamou (--aplicar) já cuida das janelas abertas.
            if (ico != atual) { atual = ico; id = Identidade(ico); marcadas = new HashSet<IntPtr>(agora); }
            HashSet<IntPtr> vivas = new HashSet<IntPtr>();
            foreach (IntPtr h in agora) if (marcadas.Contains(h) || Marcar(h, ico, id)) vivas.Add(h);
            marcadas = vivas;
            Thread.Sleep(relogio.Elapsed.TotalSeconds < 20 && agora.Count == 0 ? 150 : 1000);
            if (relogio.Elapsed.TotalSeconds < 20 && agora.Count == 0) semJanela = 0;
        }
    }

    // ---------- janelas do Claude ----------

    static readonly Dictionary<uint, bool> Conhecidos = new Dictionary<uint, bool>();

    // As janelas do app do Claude desta conta. Um segundo Claude aberto com outra pasta de dados
    // (--user-data-dir) fica de fora: ele pode ter o ícone dele.
    static List<IntPtr> Janelas()
    {
        List<IntPtr> r = new List<IntPtr>();
        HashSet<uint> vivos = new HashSet<uint>();
        EnumWindows(delegate (IntPtr h, IntPtr l)
        {
            StringBuilder c = new StringBuilder(64);
            GetClassName(h, c, 64);
            if (c.ToString() != "Chrome_WidgetWin_1") return true;
            uint pid;
            GetWindowThreadProcessId(h, out pid);
            vivos.Add(pid);
            bool e;
            if (!Conhecidos.TryGetValue(pid, out e)) Conhecidos[pid] = e = EClaude(pid);
            if (e) r.Add(h);
            return true;
        }, IntPtr.Zero);
        foreach (uint p in new List<uint>(Conhecidos.Keys)) if (!vivos.Contains(p)) Conhecidos.Remove(p);
        return r;
    }

    static string Caminho(uint pid)
    {
        IntPtr p = OpenProcess(0x1000, false, pid); // PROCESS_QUERY_LIMITED_INFORMATION
        if (p == IntPtr.Zero) return "";
        try
        {
            StringBuilder s = new StringBuilder(1024);
            int n = s.Capacity;
            return QueryFullProcessImageName(p, 0, s, ref n) ? s.ToString() : "";
        }
        finally { CloseHandle(p); }
    }

    static bool EClaude(uint pid)
    {
        string c = Caminho(pid);
        if (!c.EndsWith(@"\claude.exe", StringComparison.OrdinalIgnoreCase)) return false;
        if (c.IndexOf(@"\WindowsApps\Claude_", StringComparison.OrdinalIgnoreCase) < 0
            && c.IndexOf(@"\AnthropicClaude\", StringComparison.OrdinalIgnoreCase) < 0) return false;
        try
        {
            using (ManagementObjectSearcher s = new ManagementObjectSearcher("SELECT CommandLine FROM Win32_Process WHERE ProcessId=" + pid))
                foreach (ManagementObject o in s.Get())
                    if (((o["CommandLine"] as string) ?? "").IndexOf("--user-data-dir", StringComparison.OrdinalIgnoreCase) >= 0) return false;
        }
        catch { }
        return true;
    }

    static readonly Guid Fmt = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"); // System.AppUserModel.*

    static bool Marcar(IntPtr h, string ico, string id)
    {
        IPropertyStore ps = Loja(h);
        if (ps == null) return false;
        try
        {
            Definir(ps, 2, "\"" + Exe + "\"");  // RelaunchCommand: o que "Fixar na barra de tarefas" vai abrir
            Definir(ps, 3, ico + ",0");         // RelaunchIconResource
            Definir(ps, 4, Nome);               // RelaunchDisplayNameResource
            Definir(ps, 5, id);                 // AppUserModel.ID
            return ps.Commit() == 0;
        }
        catch { return false; }
        finally { Marshal.ReleaseComObject(ps); }
    }

    static bool Desmarcar(IntPtr h)
    {
        IPropertyStore ps = Loja(h);
        if (ps == null) return false;
        try
        {
            foreach (uint id in new uint[] { 5, 2, 3, 4 }) Definir(ps, id, null);
            return ps.Commit() == 0;
        }
        catch { return false; }
        finally { Marshal.ReleaseComObject(ps); }
    }

    static IPropertyStore Loja(IntPtr h)
    {
        IPropertyStore ps;
        Guid iid = typeof(IPropertyStore).GUID;
        return SHGetPropertyStoreForWindow(h, ref iid, out ps) == 0 ? ps : null;
    }

    static void Definir(IPropertyStore ps, uint id, string valor)
    {
        PropertyKey k = new PropertyKey();
        k.fmtid = Fmt;
        k.pid = id;
        PropVariant v = new PropVariant(); // VT_EMPTY: apaga a propriedade
        if (valor != null) { v.vt = 31; v.p = Marshal.StringToCoTaskMemUni(valor); } // VT_LPWSTR
        try
        {
            int hr = ps.SetValue(ref k, ref v);
            if (hr != 0) Marshal.ThrowExceptionForHR(hr);
        }
        finally { PropVariantClear(ref v); }
    }

    // ---------- atalhos ----------

    static string Alvo(string lnk)
    {
        try
        {
            IShellLinkW link = (IShellLinkW)new CShellLink();
            ((IPersistFile)link).Load(lnk, 0);
            StringBuilder s = new StringBuilder(1024);
            link.GetPath(s, s.Capacity, IntPtr.Zero, 4); // SLGP_RAWPATH
            Marshal.ReleaseComObject(link);
            return s.ToString();
        }
        catch { return ""; }
    }

    static bool ENosso(string lnk)
    {
        return File.Exists(lnk) && string.Equals(Alvo(lnk), Exe, StringComparison.OrdinalIgnoreCase);
    }

    // O atalho na Área de Trabalho. Se já existe um "Claude" que não é do Spark, não mexe nele.
    static string Atalho(string ico, string id)
    {
        string area = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
        string p = Path.Combine(area, Nome + ".lnk");
        if (File.Exists(p) && !ENosso(p)) p = Path.Combine(area, Nome + " (Spark).lnk");
        IShellLinkW link = (IShellLinkW)new CShellLink();
        link.SetPath(Exe);
        link.SetWorkingDirectory(Pasta);
        link.SetIconLocation(ico, 0);
        link.SetDescription("Claude, com o ícone escolhido no Spark");
        IPropertyStore ps = (IPropertyStore)link;
        Definir(ps, 5, id);
        ps.Commit();
        ((IPersistFile)link).Save(p, true);
        Marshal.ReleaseComObject(link);
        return p;
    }

    // Se a pessoa já fixou o Claude do Spark na barra de tarefas, o ícone fixado acompanha a escolha.
    static int Fixados(string ico)
    {
        int n = 0;
        if (ico == null) return n;
        foreach (string p in AtalhosFixados())
        {
            IShellLinkW link = (IShellLinkW)new CShellLink();
            ((IPersistFile)link).Load(p, 2); // STGM_READWRITE
            link.SetIconLocation(ico, 0);
            ((IPersistFile)link).Save(p, true);
            Marshal.ReleaseComObject(link);
            SHChangeNotify(0x2000, 0x1005, p, IntPtr.Zero);
            n++;
        }
        return n;
    }

    // Depois de uns minutos sem trocas, a barra de tarefas do Windows 11 perde o primeiro aviso e continua com o
    // desenho antigo no Claude fixado. Um segundo aviso resolve. Roda à parte, depois do resultado.txt, para não
    // atrasar quem chamou nem o vigia; o programa só termina quando os avisos acabam.
    static void InsistirNosFixados()
    {
        List<string> fixados = AtalhosFixados();
        if (fixados.Count == 0) return;
        new Thread(delegate ()
        {
            foreach (int espera in new int[] { 500, 1500, 3000, 5000 })
            {
                Thread.Sleep(espera);
                foreach (string p in fixados) SHChangeNotify(0x2000, 0x1005, p, IntPtr.Zero); // SHCNE_UPDATEITEM
            }
        }).Start();
    }

    static List<string> AtalhosFixados()
    {
        List<string> r = new List<string>();
        string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), @"Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar");
        if (Directory.Exists(dir)) foreach (string p in Directory.GetFiles(dir, "*.lnk")) if (ENosso(p)) r.Add(p);
        return r;
    }

    static string IdentidadeDo(string lnk)
    {
        try
        {
            IShellLinkW link = (IShellLinkW)new CShellLink();
            ((IPersistFile)link).Load(lnk, 0);
            PropertyKey k = new PropertyKey();
            k.fmtid = Fmt;
            k.pid = 5;
            PropVariant v;
            string id = ((IPropertyStore)link).GetValue(ref k, out v) == 0 && v.vt == 31 ? Marshal.PtrToStringUni(v.p) : null;
            PropVariantClear(ref v);
            Marshal.ReleaseComObject(link);
            return id;
        }
        catch { return null; }
    }

    static string IconeOriginal()
    {
        string p = Path.Combine(Pasta, "original.ico");
        return File.Exists(p) ? p : null;
    }

    static void AvisarWindows(string item)
    {
        SHChangeNotify(0x2000, 0x1005, item, IntPtr.Zero);       // SHCNE_UPDATEITEM
        SHChangeNotify(0x08000000, 0x1000, null, IntPtr.Zero);   // SHCNE_ASSOCCHANGED
    }

    // ---------- Windows ----------

    [StructLayout(LayoutKind.Sequential, Pack = 4)]
    struct PropertyKey { public Guid fmtid; public uint pid; }

    [StructLayout(LayoutKind.Explicit, Size = 24)]
    struct PropVariant { [FieldOffset(0)] public ushort vt; [FieldOffset(8)] public IntPtr p; }

    [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IPropertyStore
    {
        [PreserveSig] int GetCount(out uint c);
        [PreserveSig] int GetAt(uint i, out PropertyKey k);
        [PreserveSig] int GetValue(ref PropertyKey k, out PropVariant v);
        [PreserveSig] int SetValue(ref PropertyKey k, ref PropVariant v);
        [PreserveSig] int Commit();
    }

    [ComImport, Guid("00021401-0000-0000-C000-000000000046")]
    class CShellLink { }

    [ComImport, Guid("000214F9-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IShellLinkW
    {
        void GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder f, int cch, IntPtr pfd, uint flags);
        void GetIDList(out IntPtr ppidl);
        void SetIDList(IntPtr pidl);
        void GetDescription([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder s, int cch);
        void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string s);
        void GetWorkingDirectory([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder s, int cch);
        void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string s);
        void GetArguments([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder s, int cch);
        void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string s);
        void GetHotkey(out short h);
        void SetHotkey(short h);
        void GetShowCmd(out int c);
        void SetShowCmd(int c);
        void GetIconLocation([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder s, int cch, out int i);
        void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string s, int i);
        void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string s, uint r);
        void Resolve(IntPtr hwnd, uint flags);
        void SetPath([MarshalAs(UnmanagedType.LPWStr)] string s);
    }

    delegate bool EnumProc(IntPtr h, IntPtr l);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb, IntPtr l);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint acesso, bool herdar, uint pid);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr p, int flags, StringBuilder s, ref int n);
    [DllImport("shell32.dll")] static extern int SHGetPropertyStoreForWindow(IntPtr h, ref Guid iid, [MarshalAs(UnmanagedType.Interface)] out IPropertyStore ps);
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern void SHChangeNotify(int evento, uint flags, string item1, IntPtr item2);
    [DllImport("ole32.dll")] static extern int PropVariantClear(ref PropVariant v);
}
