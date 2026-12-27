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
  static readonly IntPtr HandleList = (IntPtr) 0x20002;

  [DllImport("kernel32", CharSet = CharSet.Unicode)]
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

  static int Main() {
    string app = Path.GetDirectoryName(Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location));
    string node = Path.Combine(app, @"resources\node.exe");
    string script = Path.Combine(app, @"resources\app\command\glopper.mjs");
    Console.CancelKeyPress += (_, press) => press.Cancel = true; // Node hears it too, and ends by itself
    Start start = new Start();
    start.Size = Marshal.SizeOf(start);
    Started started;
    string typed = Typed();
    bool isApart = typed.StartsWith(Apart + " ", StringComparison.Ordinal);
    if (isApart) typed = typed.Substring(Apart.Length);
    StringBuilder line = new StringBuilder("\"" + node + "\" \"" + script + "\"" + typed);
    start.Input = GetStdHandle(-10);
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
      Console.Error.WriteLine("Could not start " + node);
      return 1;
    }
    if (isApart) return 0; // or this one would keep open what it has inherited itself
    WaitForSingleObject(started.Process, Forever);
    int code;
    GetExitCodeProcess(started.Process, out code);
    return code;
  }
}
