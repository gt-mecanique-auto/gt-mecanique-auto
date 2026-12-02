<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=UTF-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Méthode non autorisée.']);
    exit;
}

$raw = file_get_contents('php://input');
$data = json_decode($raw ?: '', true);
if (!is_array($data)) {
    $data = $_POST;
}

if (!empty($data['_honey'])) {
    echo json_encode(['success' => true]);
    exit;
}

$nom = trim((string)($data['Nom'] ?? ''));
$telephone = trim((string)($data['Téléphone'] ?? ''));
$email = trim((string)($data['Email'] ?? ''));
$typeVehicule = trim((string)($data['Type de véhicule'] ?? 'Non précisé'));
$vehicule = trim((string)($data['Véhicule'] ?? 'Non précisé'));
$message = trim((string)($data['Message'] ?? ''));

if ($nom === '' || $telephone === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || $message === '') {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Champs obligatoires incomplets ou e-mail invalide.']);
    exit;
}

$destinataire = 'gt.mecaniqueauto@gmail.com';
$sujet = sprintf('Devis site web — %s (%s)', $nom, $vehicule !== '' ? $vehicule : $typeVehicule);

$corps = implode("\r\n", [
    "Nouvelle demande depuis le site GT Mécanique Auto :",
    "--------------------------------------------------",
    "Nom : {$nom}",
    "Téléphone : {$telephone}",
    "E-mail : {$email}",
    "Type de véhicule : {$typeVehicule}",
    "Véhicule : {$vehicule}",
    "",
    "Message :",
    $message,
]);

// Remplacez l'adresse From par une adresse de votre domaine (ex: contact@gtmecaniqueauto.fr)
// pour optimiser la délivrabilité chez OVH / o2switch / Ionos.
$headers = [
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'From: Site GT Mécanique Auto <no-reply@' . ($_SERVER['SERVER_NAME'] ?? 'localhost') . '>',
    "Reply-To: {$nom} <{$email}>",
];

$sent = @mail($destinataire, '=?UTF-8?B?' . base64_encode($sujet) . '?=', $corps, implode("\r\n", $headers));

if (!$sent) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => "Impossible d'envoyer l'e-mail via le serveur."]);
    exit;
}

echo json_encode(['success' => true]);
