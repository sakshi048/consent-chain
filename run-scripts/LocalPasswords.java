import java.io.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

public class LocalPasswords {
    public static void main(String[] args) throws Exception {
        var encoder = new BCryptPasswordEncoder(11);
        var reader = new BufferedReader(new InputStreamReader(System.in));
        String line;
        while ((line = reader.readLine()) != null) {
            var parts = line.split("\\t", -1);
            if (parts.length == 1) {
                if (line.isBlank() || line.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72)
                    throw new IllegalArgumentException("Expected a nonempty password up to 72 bytes");
                System.out.println(encoder.encode(line));
            } else {
                System.out.println(encoder.matches(parts[0], parts[1]));
            }
        }
    }
}
