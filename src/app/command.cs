// The `glop` command of an installed glop on Windows. It starts the one in the app with what somebody typed, as it is: a
// script would cut a text at its first line break. It has only what every Windows can compile.
using System;
using System.IO;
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
    public IntPtr MoreAt, Input, Output, Error;
  }

  [StructLayout(LayoutKind.Sequential)]
  struct Started {
    public IntPtr Process, Thread;
    public int Id, ThreadId;
  }

  const int Forever = -1;

  [DllImport("kernel32", CharSet = CharSet.Unicode)]
  static extern bool CreateProcessW(string program, StringBuilder line, IntPtr process, IntPtr thread, bool inherits,
    int flags, IntPtr environment, string folder, ref Start start, out Started started);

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

  static int Main() {
    string app = Path.GetDirectoryName(Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location));
    string node = Path.Combine(app, @"resources\node.exe");
    string script = Path.Combine(app, @"resources\app\command\glop.mjs");
    Console.CancelKeyPress += (_, press) => press.Cancel = true; // Node hears it too, and ends by itself
    Start start = new Start();
    start.Size = Marshal.SizeOf(start);
    Started started;
    StringBuilder line = new StringBuilder("\"" + node + "\" \"" + script + "\"" + Typed());
    // Somebody sets it for programs of their own, and this Node could refuse to start with it
    Environment.SetEnvironmentVariable("NODE_OPTIONS", null);
    // It inherits nothing, but Windows gives it the input and output of this one. .NET has copies of those, and a server that
    // Node starts would keep them open: whoever reads what `glop open` prints would wait until that server ends
    if (!CreateProcessW(node, line, IntPtr.Zero, IntPtr.Zero, false, 0, IntPtr.Zero, null, ref start, out started)) {
      Console.Error.WriteLine("Could not start " + node);
      return 1;
    }
    WaitForSingleObject(started.Process, Forever);
    int code;
    GetExitCodeProcess(started.Process, out code);
    return code;
  }
}
