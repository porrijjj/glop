// The small window that says that Glopper is updating, while Glopper itself is closed and its files are replaced. The app
// starts it from a copy, so nothing holds the files of the app:
//
//     updating.exe GLOPPER ID GROUND LINE INK SOFT X Y SCALE
//     updating.exe GLOPPER ID GROUND LINE INK SOFT INSTALLER
//
// GLOPPER is the program that opens again, ID the name by which Windows knows the app, and X and Y the middle of the window.
// It shows once it reads a line with the process of the installer, so it can be there at the very moment the app closes, and
// never does when there is none. The installer starts it the second way when Glopper is closed already, and then it shows
// right away in the middle of the main screen.
using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Runtime.Versioning;
using System.Windows.Forms;

// Or it counts as one for an older .NET, which can't read the pictures in the icon
[assembly: TargetFramework(".NETFramework,Version=v4.6")]

class Updating : Form {
  const string Title = "Updating Glopper\u2026"; // by which the installer finds it
  const string Says = "It will reopen automatically.";
  const int Often = 100;
  const int Longest = 120000; // after the end of the installer, when nothing opens at all
  const int Hangs = 600000; // an installer that isn't done by then
  const string Stuck = "The Glopper update is taking too long and may be stuck. Your projects and settings are safe. Restart your computer, then try opening Glopper. If it does not open, download the installer from https://github.com/porrijjj/glopper/releases and run it.";
  const int Largest = 256; // of the pictures in the icon
  const int Shadow = 0x20000; // CS_DROPSHADOW
  const TextFormatFlags Plain = TextFormatFlags.NoPadding;

  // As the page calls them, before anything is scaled
  const int Space1 = 4, Space4 = 16, Space5 = 24, Sign = 40, Text2 = 13, Text4 = 16;

  [DllImport("user32")]
  static extern bool SetProcessDpiAwarenessContext(IntPtr which);
  static readonly IntPtr EachScreen = new IntPtr(-4);

  [DllImport("shell32", CharSet = CharSet.Unicode)]
  static extern int SetCurrentProcessExplicitAppUserModelID(string id);

  [DllImport("user32", CharSet = CharSet.Unicode, EntryPoint = "MessageBoxW")]
  static extern int ShowBox(IntPtr owner, string says, string title, uint kind);
  const uint InFront = 0x10 | 0x10000 | 0x40000; // MB_ICONSTOP, MB_SETFOREGROUND and MB_TOPMOST, as in the installer

  readonly float scale;
  readonly Color line, ink, soft;
  readonly Font title, says;
  readonly Bitmap icon;
  readonly Size titleSize, saysSize;

  int Scaled(int size) { return (int)Math.Round(size * scale); }

  public Updating(Point middle, float scale, Color[] colors) {
    this.scale = scale;
    BackColor = colors[0];
    line = colors[1];
    ink = colors[2];
    soft = colors[3];
    title = new Font("Segoe UI Semibold", Scaled(Text4), GraphicsUnit.Pixel);
    says = new Font("Segoe UI", Scaled(Text2), GraphicsUnit.Pixel);
    Icon = new Icon(GetType().Assembly.GetManifestResourceStream("icon.ico"), Largest, Largest);
    icon = Icon.ToBitmap();
    titleSize = TextRenderer.MeasureText(Title, title, Size.Empty, Plain);
    saysSize = TextRenderer.MeasureText(Says, says, Size.Empty, Plain);

    Text = Title;
    FormBorderStyle = FormBorderStyle.None;
    AutoScaleMode = AutoScaleMode.None;
    StartPosition = FormStartPosition.Manual;
    TopMost = true; // or it could open behind what somebody has beside Glopper
    int words = Math.Max(titleSize.Width, saysSize.Width);
    int height = Math.Max(Scaled(Sign), titleSize.Height + Scaled(Space1) + saysSize.Height);
    Size = new Size(Scaled(Space5 + Sign + Space4 + Space5) + words, height + 2 * Scaled(Space5));
    Location = new Point(middle.X - Width / 2, middle.Y - Height / 2);
  }

  protected override bool ShowWithoutActivation { get { return true; } }

  protected override CreateParams CreateParams {
    get {
      CreateParams its = base.CreateParams;
      its.ClassStyle |= Shadow;
      return its;
    }
  }

  protected override void OnPaint(PaintEventArgs e) {
    using (var pen = new Pen(line)) e.Graphics.DrawRectangle(pen, 0, 0, Width - 1, Height - 1);
    int sign = Scaled(Sign), left = Scaled(Space5 + Sign + Space4);
    e.Graphics.InterpolationMode = InterpolationMode.HighQualityBicubic;
    e.Graphics.PixelOffsetMode = PixelOffsetMode.HighQuality;
    e.Graphics.DrawImage(icon, new Rectangle(Scaled(Space5), (Height - sign) / 2, sign, sign));
    int top = (Height - titleSize.Height - Scaled(Space1) - saysSize.Height) / 2;
    TextRenderer.DrawText(e.Graphics, Title, title, new Point(left, top), ink, Plain);
    TextRenderer.DrawText(e.Graphics, Says, says, new Point(left, top + titleSize.Height + Scaled(Space1)), soft, Plain);
  }

  static bool HasWindow(string glopper) {
    return Process.GetProcessesByName(Path.GetFileNameWithoutExtension(glopper)).Any(one => {
      try {
        return one.MainWindowHandle != IntPtr.Zero && string.Equals(one.MainModule.FileName, glopper, StringComparison.OrdinalIgnoreCase);
      } catch (Exception) {
        return false; // it has just ended
      }
    });
  }

  static Point MiddleOfMainScreen() {
    Rectangle all = Screen.PrimaryScreen.WorkingArea;
    return new Point(all.X + all.Width / 2, all.Y + all.Height / 2);
  }

  static float ScaleOfMainScreen() {
    using (Graphics screen = Graphics.FromHwnd(IntPtr.Zero)) return screen.DpiX / 96;
  }

  // Until somebody has read it, Glopper opens after all, or the installer closes the window and says something itself
  void SayStuck() {
    Hide();
    ShowBox(IntPtr.Zero, Stuck, "Glopper", InFront);
    Close();
  }

  // None when it has ended already, or nobody knows it
  static Process Running(string id) {
    try {
      return Process.GetProcessById(int.Parse(id));
    } catch (Exception) {
      return null;
    }
  }

  static void Main(string[] words) {
    Environment.CurrentDirectory = AppDomain.CurrentDomain.BaseDirectory; // or nobody could remove the one it was started in
    SetProcessDpiAwarenessContext(EachScreen);
    SetCurrentProcessExplicitAppUserModelID(words[1]); // so it stands where Glopper was in the taskbar
    Color[] colors = words.Skip(2).Take(4).Select(ColorTranslator.FromHtml).ToArray();
    string[] rest = words.Skip(6).ToArray();
    bool isByInstaller = rest.Length == 1;
    Point middle = isByInstaller ? MiddleOfMainScreen() : new Point(int.Parse(rest[0]), int.Parse(rest[1]));
    float scale = isByInstaller ? ScaleOfMainScreen() : float.Parse(rest[2], CultureInfo.InvariantCulture);
    var window = new Updating(middle, scale, colors);
    string id = isByInstaller ? rest[0] : Console.ReadLine();
    if (id == null) return;
    Process installer = Running(id);
    Stopwatch idle = Stopwatch.StartNew(), all = Stopwatch.StartNew();
    var timer = new Timer { Interval = Often };
    timer.Tick += (_, __) => {
      if (HasWindow(words[0])) {
        window.Close();
        return;
      }
      if (installer == null || installer.HasExited) {
        if (idle.ElapsedMilliseconds > Longest) window.Close();
        return;
      }
      idle.Restart();
      if (all.ElapsedMilliseconds > Hangs && window.Visible) window.SayStuck();
    };
    window.FormClosed += (_, __) => Environment.Exit(0); // also while the box is open
    timer.Start();
    Application.Run(window);
  }
}
