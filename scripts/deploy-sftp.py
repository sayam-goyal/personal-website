"""Upload build output in a single archive with a dedicated SSH key and pinned host key."""
import os
from pathlib import Path
import shlex
import subprocess
import tarfile
import tempfile


def main():
    host = os.environ['SSH_HOST']
    port = os.environ['SSH_PORT']
    user = os.environ['SSH_USER']
    destination = os.environ.get('SSH_DIRECTORY', '').strip()
    if host != '92.113.28.123' or port != '65002' or user != 'u509134529':
        raise ValueError('Connection settings must match the verified Hostinger account')
    if not destination.startswith('/') or destination in ('/', '/home', '/home/u509134529'):
        raise ValueError('Set HOSTINGER_SSH_DIRECTORY to the absolute website public_html path')
    if Path(destination).name != 'public_html' or '..' in Path(destination).parts:
        raise ValueError('Deployment destination must be a public_html directory without parent traversal')
    source = Path('dist').resolve()
    if not (source / 'index.html').is_file():
        raise ValueError('Build output is missing; run npm run build first')
    files = sorted(
        (p for p in source.rglob('*') if p.is_file() and not any(part.startswith('.') for part in p.relative_to(source).parts)),
        key=lambda p: (p.suffix == '.html', str(p)),
    )
    with tempfile.TemporaryDirectory(prefix='hostinger-deploy-') as directory:
        key = Path(directory) / 'deploy_key'
        key.write_text(os.environ['SSH_PRIVATE_KEY'].strip() + '\n')
        key.chmod(0o600)
        archive = Path(directory) / 'site.tar.gz'
        with tarfile.open(archive, 'w:gz') as tar:
            for path in files:
                tar.add(path, arcname=path.relative_to(source).as_posix(), recursive=False)
        size_mb = archive.stat().st_size / (1024 * 1024)
        print(f'Uploading {len(files)} files ({size_mb:.1f} MB compressed) over verified SSH.', flush=True)
        remote_cmd = 'set -eu; tar -xzf - --no-same-owner -C ' + shlex.quote(destination)
        with archive.open('rb') as stream:
            subprocess.run([
                'ssh', '-F', '/dev/null', '-p', port, '-i', str(key),
                '-o', 'BatchMode=yes', '-o', 'IdentitiesOnly=yes',
                '-o', 'StrictHostKeyChecking=yes',
                '-o', 'UserKnownHostsFile=' + str(Path('.github/hostinger_known_hosts').resolve()),
                '-o', 'HostKeyAlgorithms=ssh-ed25519',
                '-o', 'ConnectTimeout=15', '-o', 'ConnectionAttempts=1',
                '-o', 'ServerAliveInterval=15', '-o', 'ServerAliveCountMax=2',
                user + '@' + host,
                remote_cmd,
            ], stdin=stream, check=True, timeout=180)
    print('Upload complete. Existing remote files and .htaccess were preserved.', flush=True)


if __name__ == '__main__':
    main()
