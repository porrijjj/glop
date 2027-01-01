// The `glopper` command of an installed Glopper on Windows. It starts the one in the app with what somebody typed, as
// it is: a script would cut a text at its first line break. It has only what every Windows can compile.
//
//     glopper.exe --apart serve
//
// `--apart` is for the app: it starts that and ends at once.
using System;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

static class Command {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  struct Start {
    public int Size;
    public string Reserved, Desktop, Title;
    public int X, Y, Width, Height, Columns, Rows, Fill, Flags;
    public short Show, More;
    public IntPtr MoreAt, Input, Output, Error, Attributes;
  }

  [StructLayout(LayoutKind.Sequential)]
  struct Started {
    public IntPtr Process, Thread;
    public int Id, ThreadId;
  }

  const int Forever = -1;
  const string Apart = " --apart";
  const int UsesHandles = 0x100;
  const int IsExtended = 0x80000;
  const int NoWindow = 0x8000000;
  const int InUse = 32;
  const int Patience = 60000; // an update holds a command up for a few seconds
  const int Often = 1000;
  const int Longest = 5000; // for a command that is told to end
  const int TimedOut = 0x102;
  // Names the command that started a program. A command in there belongs to that one while it runs, and would otherwise wait
  // for an update that waits for it. A program that stays open longer, such as an editor, keeps the name of one that is over
  const string Inside = "GLOPPER_INSIDE";
  // Says that this sends something into the input of a command once it has to end. `until-closing.ts` has it too
  const string Told = "GLOPPER_TOLD";
  const string Stopped = "Glopper is closing, so waiting stopped. Run the same command again";
  const string Updating = "Glopper is still being updated, so this command did not run. Try again in a minute";
  static readonly IntPtr HandleList = (IntPtr) 0x20002;

  [DllImport("kernel32", CharSet = CharSet.Unicode, SetLastError = true)]
  static extern bool CreateProcessW(string program, StringBuilder line, IntPtr process, IntPtr thread, bool inherits,
    int flags, IntPtr environment, string folder, ref Start start, out Started started);

  [DllImport("kernel32")]
  static extern IntPtr GetStdHandle(int which);

  [DllImport("kernel32")]
  static extern bool SetHandleInformation(IntPtr one, int mask, int flags);

  [DllImport("kernel32")]
  static extern int GetConsoleCP();

  [DllImport("kernel32")]
  static extern bool InitializeProcThreadAttributeList(IntPtr list, int count, int flags, ref IntPtr size);

  [DllImport("kernel32")]
  static extern bool UpdateProcThreadAttribute(IntPtr list, int flags, IntPtr which, IntPtr value, IntPtr size,
    IntPtr before, IntPtr after);

  [DllImport("kernel32")]
  static extern int WaitForSingleObject(IntPtr one, int time);

  [DllImport("kernel32")]
  static extern bool CreatePipe(out IntPtr read, out IntPtr write, IntPtr security, int size);

  [DllImport("kernel32")]
  static extern bool WriteFile(IntPtr file, byte[] all, int count, out int written, IntPtr overlapped);

  [DllImport("kernel32")]
  static extern bool CloseHandle(IntPtr one);

  [DllImport("kernel32")]
  static extern bool TerminateProcess(IntPtr one, int code);

  [DllImport("kernel32")]
  static extern bool GetExitCodeProcess(IntPtr one, out int code);

  // Everything after the name of this program, untouched
  static string Typed() {
    string line = Environment.CommandLine;
    bool quoted = false;
    int at = 0;
    for (; at < line.Length && (quoted || !char.IsWhiteSpace(line[at])); at++)
      if (line[at] == '"') quoted = !quoted;
    return line.Substring(at);
  }

  // Lets a program that is started inherit these and nothing else
  static IntPtr OnlyThese(IntPtr[] handles) {
    if (handles.Length == 0) return IntPtr.Zero;
    IntPtr size = IntPtr.Zero;
    InitializeProcThreadAttributeList(IntPtr.Zero, 1, 0, ref size);
    IntPtr list = Marshal.AllocHGlobal(size);
    IntPtr all = Marshal.AllocHGlobal(handles.Length * IntPtr.Size);
    Marshal.Copy(handles, 0, all, handles.Length);
    InitializeProcThreadAttributeList(list, 1, 0, ref size);
    UpdateProcThreadAttribute(list, 0, HandleList, all, (IntPtr) (handles.Length * IntPtr.Size), IntPtr.Zero, IntPtr.Zero);
    return list;
  }

  // By which commands and an installer find each other, only for the Glopper in this folder. `installer.nsh` has the same names
  static string Named(string sign, string app) {
    return @"Local\Glopper " + sign + " " + app.ToLowerInvariant().Replace('\\', '/');
  }

  // Windows takes it back from a program that ends in any way
  static EventWaitHandle Runs(string app) {
    return new EventWaitHandle(false, EventResetMode.ManualReset, Named("runs", app));
  }

  // Says that the command with this ID runs
  static string Its(string id) {
    return @"Local\Glopper command " + id;
  }

  static bool IsInside() {
    string id = Environment.GetEnvironmentVariable(Inside);
    EventWaitHandle its;
    if (string.IsNullOrEmpty(id) || !EventWaitHandle.TryOpenExisting(Its(id), out its)) return false;
    its.Dispose();
    return true;
  }

  // Waits while an update has the turn. What this starts then is already the new Glopper. After that `runs` says that a command runs, and no update begins until it is closed.
  // Gives whether the command can start
  static bool TakeTurn(string app, out EventWaitHandle runs) {
    runs = null;
    try {
      runs = Runs(app); // before it looks, or both could begin at once
      if (IsInside()) return true;
      Mutex update;
      if (!Mutex.TryOpenExisting(Named("updates", app), out update)) return true;
      runs.Dispose();
      try {
        if (!update.WaitOne(Patience)) return false;
      } catch (AbandonedMutexException) { } // the installer has ended without giving it back
      runs = Runs(app);
      update.ReleaseMutex();
      update.Dispose();
    } catch (UnauthorizedAccessException) { } // another user has them. No update can replace a Node that runs, either way
    return true;
  }

  // Also when this one may not open the sign, which is only there while Glopper is updated or about to be uninstalled
  static bool IsClosing(string app) {
    try {
      Mutex update;
      if (!Mutex.TryOpenExisting(Named("updates", app), out update)) return false;
      update.Dispose();
    } catch (UnauthorizedAccessException) { }
    return true;
  }

  // `glopper wait` can run for days, so it ends as soon as an update or the uninstaller has the turn. It only saves
  // where it ended once it has said so, and nothing is lost when it has to be ended by force
  static void EndOnceClosing(string app, IntPtr process, IntPtr tell) {
    while (WaitForSingleObject(process, Often) == TimedOut) {
      if (!IsClosing(app)) continue;
      int written;
      WriteFile(tell, new byte[] { 1 }, 1, out written, IntPtr.Zero);
      if (WaitForSingleObject(process, Longest) != TimedOut) return;
      Console.Error.WriteLine(Stopped);
      TerminateProcess(process, 1);
    }
  }

  static bool Is(string typed, string command) {
    return typed.Trim() == command || typed.TrimStart().StartsWith(command + " ", StringComparison.Ordinal);
  }

  static int Main() {
    string app = Path.GetDirectoryName(Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location));
    string node = Path.Combine(app, @"resources\node.exe");
    string script = Path.Combine(app, @"resources\app\command\glopper.mjs");
    string typed = Typed();
    bool isApart = typed.StartsWith(Apart + " ", StringComparison.Ordinal);
    if (isApart) typed = typed.Substring(Apart.Length);
    EventWaitHandle runs, its = null;
    if (!TakeTurn(app, out runs)) {
      Console.Error.WriteLine(Updating);
      return 1;
    }
    // That one goes on until somebody ends it, which an update does itself
    if (Is(typed, "serve")) {
      if (runs != null) runs.Close();
    } else {
      string id = Guid.NewGuid().ToString("N");
      its = new EventWaitHandle(false, EventResetMode.ManualReset, Its(id));
      Environment.SetEnvironmentVariable(Inside, id);
    }
    Console.CancelKeyPress += (_, press) => press.Cancel = true; // Node hears it too, and ends by itself
    Start start = new Start();
    start.Size = Marshal.SizeOf(start);
    Started started;
    StringBuilder line = new StringBuilder("\"" + node + "\" \"" + script + "\"" + typed);
    bool isWaiting = Is(typed, "wait");
    IntPtr told = IntPtr.Zero, tell = IntPtr.Zero;
    if (isWaiting) isWaiting = CreatePipe(out told, out tell, IntPtr.Zero, 0);
    Environment.SetEnvironmentVariable(Told, isWaiting ? "1" : null);
    start.Input = isWaiting ? told : GetStdHandle(-10);
    start.Output = GetStdHandle(-11);
    start.Error = GetStdHandle(-12);
    // .NET has copies of those, and a server that Node starts would keep them open: whoever reads what `glopper open`
    // prints would wait until that server ends. So Node gets these three by name, and one that isn't there is left out
    IntPtr[] given = new[] { start.Input, start.Output, start.Error }.Distinct()
      .Where(one => SetHandleInformation(one, 1, 1)).ToArray();
    start.Flags = UsesHandles;
    start.Attributes = OnlyThese(given);
    int flags = IsExtended | (GetConsoleCP() == 0 ? NoWindow : 0); // where there is no terminal, Node would open one
    // Somebody sets it for programs of their own, and this Node could refuse to start with it
    Environment.SetEnvironmentVariable("NODE_OPTIONS", null);
    if (!CreateProcessW(node, line, IntPtr.Zero, IntPtr.Zero, given.Length > 0, flags, IntPtr.Zero, null, ref start, out started)) {
      Console.Error.WriteLine(Marshal.GetLastWin32Error() == InUse ? Updating : "Could not start " + node);
      return 1;
    }
    if (isApart) return 0; // or this one would keep open what it has inherited itself
    if (isWaiting) {
      CloseHandle(told);
      EndOnceClosing(app, started.Process, tell);
    }
    WaitForSingleObject(started.Process, Forever);
    int code;
    GetExitCodeProcess(started.Process, out code);
    GC.KeepAlive(runs);
    GC.KeepAlive(its);
    return code;
  }
}
